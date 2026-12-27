# How do I…

A search-only video library for kids. It plays YouTube videos from approved channels, with no feed, comments, Shorts or links out.

## Rules built in
- Pick one, stick with it: pause and rewind are fine, skipping ahead is not. Stopping early means a 3-minute wait before a different video (`breakMinutes` in `site/data/settings.json`).
- Closing and reopening doesn't skip the wait. If a tablet wipes the site's memory on exit, each opening starts with the wait; set `waitWhenForgotten` to false to turn that off.
- No daily limit. To add one, set `dailyMinutes` in the same file; 0 means off.

## Set up once
1. Put this folder in a new repository on a **personal** GitHub account. The free plan needs the repository to be public for Pages, so keep names out of it.
2. In Google Cloud, on a **personal** Google account, create a project, turn on "YouTube Data API v3" and create an API key limited to that API.
3. In the repository: Settings > Secrets and variables > Actions > New repository secret, named `YT_API_KEY`.
4. Settings > Pages > Source: GitHub Actions.
5. Actions > "Refresh library and publish" > Run workflow.
6. On the tablet, open `tablet-test.html` at the site's address before relying on it.

These menu names are from memory and may have moved.

## After that
It refreshes every Monday by itself. GitHub may pause the schedule after a long stretch with no repository activity; pressing Run workflow restarts it.
- Remove a video or channel: add its ID or @handle to `config/blocks.json`.
- Add a channel: add it to `config/approved.json`.
- What was filtered and why: the `report` file on each run in Actions.

## Limits
- The limits are stored on each device, so clearing browser data or changing the clock resets them.
- The filter reads titles and tags. It does not watch videos.
- YouTube may still show ads.
- The site does not block YouTube anywhere else on the device.
