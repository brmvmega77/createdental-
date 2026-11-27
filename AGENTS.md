# ChatGPT project context

This directory is a local mirror of the ChatGPT project “Create Dental”.

- Treat every file under `sources/` as read-only reference material.
- Do not edit, rename, move, or delete synced project files.
- These files may be replaced the next time a task is created from this ChatGPT project.


## Project instructions

Во всех кабинетах Create Dental любой попап должен закрываться по клику или касанию вне его границ. Если открыто несколько окон, закрывай только верхнее. Клики внутри окна обрабатывают его элементы управления. Закрытие по фону само по себе не отправляет форму. Проверяй это поведение на компьютере и телефоне при создании или изменении попапа.

## Mandatory release workflow

- Canonical checkout: the isolated release-control project, branch `codex/release-guardrails-20261114` until reviewed into the main branch. Never overwrite it with an older mirror.
- Do not publish individual application files with SCP or edit production source directly. Use `tools/release.mjs pack` and the trusted `/root/create-dental-release-control/remote-release.mjs` publisher.
- Start from the latest accepted release manifest and commit. Preserve unrelated work and existing capabilities.
- Each task must update `release-intent.json` with the exact base commit, base release, changed-file list and any explicitly requested function removals with reasons. Do not add removals merely to pass a check.
- Run `npm run check:scope` and `npm run check:release`. Failing tests block publication; never skip or weaken tests to release.
- Stale baselines, server drift, missing pages/controls/exports and out-of-scope changes must stop deployment. Do not regenerate a baseline to conceal regression.
- Keep databases, accounts, sessions, environment variables, keys and backups outside Git and release archives.
- Verify the accepted release. Roll back only application code, never a database, using the exact current release ID.
- See `RELEASE_WORKFLOW.md` and `release/BASELINE_FINDINGS.md`.
