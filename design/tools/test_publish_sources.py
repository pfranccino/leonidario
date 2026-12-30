"""What the daily update may publish by itself, and when it has to wait. No network: gh is replaced by a fake.

Run: python -m unittest discover -s design/tools -p "test_*.py"
"""
import contextlib
import io
import os
import unittest
from unittest import mock

import compare_data
import publish_sources

BOT_COMMIT = {"author": {"login": publish_sources.BOT}}
PERSON_COMMIT = {"author": {"login": "pfranccino"}}
UNKNOWN_COMMIT = {"author": None}


class FakeGitHub:
    """Answers the calls the script makes and remembers what it was asked to change."""

    def __init__(self, pending_commits=(), ci="success", develop_moves=False, refused_merges=0, open_release=""):
        self.pending = list(pending_commits)
        self.ci = ci
        self.develop_moves = develop_moves
        self.refused_merges = refused_merges
        self.runs, self.merged, self.comments = [], [], []
        self.reported = []
        self.open_release = open_release

    def api(self, path, *arguments):
        if path == "pulls/7":
            return {"head": {"sha": "data", "ref": "chore/sources-update"}}
        if path == "branches/develop":
            return {"commit": {"sha": "tip"}}
        if path == "compare/main...tip":
            return {"ahead_by": len(self.pending), "commits": self.pending[:250]}
        if path.endswith("/dispatches"):
            branch = next(argument for argument in arguments if argument.startswith("ref=")).removeprefix("ref=")
            self.runs.append(branch)
            return {"workflow_run_id": len(self.runs)}
        if path.startswith("actions/runs/"):
            on_develop = self.runs[-1] == "develop"
            commit = "tip" if on_develop else "data"
            if on_develop and self.develop_moves:
                commit = "newer"
            return {"head_sha": commit, "status": "completed", "conclusion": self.ci, "html_url": "run"}
        if path.startswith("statuses/"):
            assert "context=site" in arguments and "state=success" in arguments
            self.reported.append(path.removeprefix("statuses/"))
            return {}
        raise AssertionError(f"unexpected call: {path}")

    def gh(self, *arguments):
        if arguments[:2] == ("pr", "merge"):
            if self.refused_merges:
                self.refused_merges -= 1
                raise publish_sources.PublishError("not mergeable yet")
            self.merged.append((arguments[2], arguments[-1]))
        elif arguments[:2] == ("pr", "comment"):
            self.comments.append(arguments[-1])
        elif arguments[:2] == ("pr", "create"):
            return "https://github.com/owner/name/pull/8"
        elif arguments[:2] == ("pr", "list"):
            return self.open_release
        else:
            raise AssertionError(f"unexpected call: {arguments}")
        return ""


def publish(github, *arguments):
    with mock.patch.multiple(publish_sources, api=github.api, gh=github.gh), \
            mock.patch.object(publish_sources.time, "sleep"), \
            mock.patch("sys.argv", ["publish_sources.py", *arguments]), \
            mock.patch.dict(os.environ, {"GITHUB_REPOSITORY": "owner/name"}), \
            contextlib.redirect_stdout(io.StringIO()):
        return publish_sources.main()


class PublishTest(unittest.TestCase):
    def test_ordinary_day_reaches_production_with_the_commits_ci_checked(self):
        github = FakeGitHub([BOT_COMMIT, BOT_COMMIT])
        self.assertEqual(publish(github, "--data-pr", "7"), 0)
        self.assertEqual(github.runs, ["chore/sources-update", "develop"])
        self.assertEqual(github.reported, ["data", "tip"])
        self.assertEqual(github.merged, [("7", "data"), ("8", "tip")])
        self.assertEqual(github.comments, [])

    def test_nothing_is_merged_or_reported_as_passed_if_ci_fails(self):
        for conclusion in ("failure", "cancelled", "skipped", None):
            github = FakeGitHub([BOT_COMMIT], ci=conclusion)
            self.assertEqual(publish(github, "--data-pr", "7"), 1)
            self.assertEqual((github.merged, github.reported), ([], []))
        self.assertEqual(len(github.comments), 1)

    def test_someone_elses_work_in_develop_never_goes_to_production(self):
        for other in (PERSON_COMMIT, UNKNOWN_COMMIT):
            github = FakeGitHub([BOT_COMMIT, other, BOT_COMMIT])
            self.assertEqual(publish(github, "--data-pr", "7"), 0)
            self.assertEqual(github.merged, [("7", "data")])
            self.assertEqual(len(github.comments), 1)

    def test_a_list_of_commits_cut_short_counts_as_someone_elses_work(self):
        github = FakeGitHub([BOT_COMMIT] * 251)
        publish(github)
        self.assertEqual(github.merged, [])

    def test_develop_changing_during_ci_stops_the_release(self):
        github = FakeGitHub([BOT_COMMIT], develop_moves=True)
        self.assertEqual(publish(github, "--data-pr", "7"), 1)
        self.assertEqual((github.merged, github.reported), ([("7", "data")], ["data"]))

    def test_day_without_changes_does_nothing(self):
        github = FakeGitHub()
        self.assertEqual(publish(github), 0)
        self.assertEqual((github.runs, github.merged), ([], []))

    def test_yesterdays_update_left_in_develop_is_published_today(self):
        github = FakeGitHub([BOT_COMMIT, BOT_COMMIT])
        self.assertEqual(publish(github), 0)
        self.assertEqual(github.merged, [("8", "tip")])

    def test_a_release_already_open_is_reused(self):
        github = FakeGitHub([BOT_COMMIT], open_release="5")
        self.assertEqual(publish(github), 0)
        self.assertEqual(github.merged, [("5", "tip")])

    def test_merge_waits_for_github_to_count_the_check(self):
        github = FakeGitHub(refused_merges=2)
        self.assertEqual(publish(github, "--data-pr", "7"), 0)
        self.assertEqual(github.merged, [("7", "data")])


def data(flamingos=125, shops=12_875):
    """A map of 13,000 points unless told otherwise."""
    return {"categorias": [{"nombre": "Flamencos", "grupo": "coleccionables"}, {"nombre": "Tiendas", "grupo": "lugares"}],
            "puntos": [[f"f{index}", 0] for index in range(flamingos)] + [[f"s{index}", 1] for index in range(shops)]}


class ReasonsToReviewTest(unittest.TestCase):
    def reasons(self, after=None, added=0, removed=0, moved=0, untranslated=0):
        return compare_data.reasons_to_review(data(), after or data(), added, removed, moved, untranslated)

    def test_the_busiest_normal_day_goes_through(self):
        self.assertEqual(self.reasons(added=73, removed=35, moved=49), [])

    def test_a_large_change_waits(self):
        for change in ({"removed": 262}, {"moved": 262}, {"added": 900}):
            self.assertEqual(len(self.reasons(**change)), 1, change)

    def test_a_different_number_of_collectibles_waits(self):
        self.assertEqual(len(self.reasons(after=data(flamingos=124))), 1)
        self.assertEqual(len(self.reasons(after=data(flamingos=126))), 1)

    def test_an_untranslated_note_waits(self):
        self.assertEqual(len(self.reasons(untranslated=1)), 1)


if __name__ == "__main__":
    unittest.main()
