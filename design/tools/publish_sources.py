"""Publishes the daily sources update without anyone pressing a button: data pull request -> develop -> main.

sources-watch.yml runs it after opening the pull request. compare_data.py has already decided whether the change is
ordinary: if it is not, this script gets no pull request number and the pull request waits for Paul.

1. With --data-pr, it runs CI on the pull request's branch and, if it passes, merges it into develop.
2. If everything develop has and main does not was put there by the bot, it runs CI on develop and merges develop into
   main. If there is anyone else's work, the data stays in develop: only a person takes that work to production.

GitHub does not start workflows from what a workflow's own token does, except when it asks for one by name. That is
why CI is started here (workflow_dispatch in ci.yml). GitHub does not count the checks of a run started that way
towards the required ones, so when it passes this script reports it itself, as the "site" status of the exact commit
that was tested, with a link to the run. Every merge names that same commit, so nothing newer can slip in.

Usage: python publish_sources.py [--data-pr <number>]
It needs gh with GH_TOKEN, and GITHUB_REPOSITORY (owner/name). It exits with 1 if CI fails or a merge is refused.
"""
import argparse
import json
import os
import subprocess
import sys
import time

BOT = "github-actions[bot]"
DEVELOP, MAIN = "develop", "main"
OWNER_MENTION = "@pfranccino"
CI_WORKFLOW = "ci.yml"
REQUIRED_CHECK = "site"
# The version of the API whose answer to a dispatch carries the id of the run it started.
API_VERSION_HEADER = "X-GitHub-Api-Version: 2026-03-10"
CI_POLL_SECONDS = 20
CI_LIMIT_SECONDS = 25 * 60
# Right after CI ends, GitHub can take a moment to count the check and accept the merge.
MERGE_ATTEMPTS = 6
MERGE_RETRY_SECONDS = 10


class PublishError(Exception):
    """Something that leaves the update waiting for a person."""


def gh(*arguments):
    result = subprocess.run(["gh", *arguments], capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        raise PublishError(f"gh {' '.join(arguments[:3])}: {result.stderr.strip()}")
    return result.stdout.strip()


def api(path, *arguments):
    return json.loads(gh("api", f"repos/{os.environ['GITHUB_REPOSITORY']}/{path}", *arguments))


def run_ci(branch, commit):
    """Runs CI on the branch and, only if it passed on that exact commit, reports it as the required check."""
    run_id = api(f"actions/workflows/{CI_WORKFLOW}/dispatches", "-X", "POST", "-H", API_VERSION_HEADER,
                 "-f", f"ref={branch}")["workflow_run_id"]
    deadline = time.monotonic() + CI_LIMIT_SECONDS
    while True:
        run = api(f"actions/runs/{run_id}")
        if run["head_sha"] != commit:
            raise PublishError(f"la rama {branch} cambió mientras se publicaba")
        if run["status"] == "completed":
            break
        if time.monotonic() > deadline:
            raise PublishError(f"las pruebas no terminaron a tiempo: {run['html_url']}")
        time.sleep(CI_POLL_SECONDS)
    if run["conclusion"] != "success":
        raise PublishError(f"fallaron las pruebas: {run['html_url']}")
    print(f"CI passed on {branch} ({commit[:8]}): {run['html_url']}")
    api(f"statuses/{commit}", "-X", "POST", "-f", "state=success", "-f", f"context={REQUIRED_CHECK}",
        "-f", f"target_url={run['html_url']}", "-f", "description=Passed in the CI run started by sources-watch.yml")


def merge(number, commit):
    for attempt in range(1, MERGE_ATTEMPTS + 1):
        try:
            # --admin only skips Paul's approval, which the ruleset lets this bot do without. The "site" check has no
            # exceptions: without it GitHub refuses the merge.
            gh("pr", "merge", str(number), "--merge", "--admin", "--match-head-commit", commit)
            print(f"Merged #{number}")
            return
        except PublishError:
            if attempt == MERGE_ATTEMPTS:
                raise
            time.sleep(MERGE_RETRY_SECONDS)


def comment(number, text):
    gh("pr", "comment", str(number), "--body", text)


def publish_to_develop(number):
    pull = api(f"pulls/{number}")
    commit = pull["head"]["sha"]
    run_ci(pull["head"]["ref"], commit)
    merge(number, commit)


def written_by_others(commits):
    return [commit for commit in commits if (commit["author"] or {}).get("login") != BOT]


def release_pull_request():
    """The open pull request from develop to main, or a new one."""
    number = gh("pr", "list", "--base", MAIN, "--head", DEVELOP, "--state", "open", "--json", "number",
                "--jq", ".[0].number // empty")
    if number:
        return number
    # It answers with the address of the new pull request, which ends in its number.
    url = gh("pr", "create", "--base", MAIN, "--head", DEVELOP,
             "--title", f"release: sources update of {time.strftime('%Y-%m-%d', time.gmtime())}",
             "--body", "Publica la actualización diaria de las fuentes. Solo lleva commits del robot"
                       " (`sources-watch.yml`) y se mergea solo cuando pasan las pruebas.")
    return url.rsplit("/", 1)[-1]


def publish_to_main():
    """Returns why the update stays in develop, or None if it was published or there was nothing to publish."""
    # One fixed commit for the comparison, CI and the merge: whatever reaches develop meanwhile stays out.
    commit = api(f"branches/{DEVELOP}")["commit"]["sha"]
    comparison = api(f"compare/{MAIN}...{commit}")
    if comparison["ahead_by"] == 0:
        print("main already has everything in develop")
        return None
    commits = comparison["commits"]
    # The answer lists a limited number of commits: if some are missing, they cannot be vouched for.
    if len(commits) < comparison["ahead_by"] or written_by_others(commits):
        return "`develop` tiene otros cambios que todavía no están en producción"
    run_ci(DEVELOP, commit)
    merge(release_pull_request(), commit)
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-pr", type=int)
    number = parser.parse_args().data_pr
    try:
        if number:
            publish_to_develop(number)
        waiting = publish_to_main()
    except PublishError as error:
        print(f"::error::{error}")
        if number:
            comment(number, f"{OWNER_MENTION} no pude terminar de publicar esta actualización: {error}")
        return 1
    if waiting:
        print(f"Not published to main: {waiting}")
        if number:
            comment(number, f"{OWNER_MENTION} los puntos quedaron en `stg.leonidario.app`, no en producción: {waiting}."
                            " Salen con el próximo PR de `develop` a `main`.")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
