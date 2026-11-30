# Project dashboards

Open `/dashboards` on your Ground Control relay after signing in. Create a project, add dashboards, and arrange cards for missions, queue status, activity, or notes. The built-in Getting Started dashboard is a generic example. It is source code, not a user profile.

Each saved project lives at `<relay dataDir>/projects/<project-id>/dashboards.json`. The runtime `data/` directory is ignored by Git. Keep your own data directory outside the repository when deploying or packaging. Back it up separately; deleting or recloning the repository does not migrate it.

The project ID can match a mission's `project_id` or `workspace` to display linked missions. Cards use the existing authenticated board feed and never accept arbitrary URLs, filesystem paths, scripts, or provider credentials. Project definitions are validated and bounded before being written. The dashboard API requires owner board access; writes also require a same-origin browser request and the dashboard edit header.

This layout is intentionally generic. Private integrations can contribute data through authenticated, owner-scoped adapters without placing their configurations or client records in this repository. The older HQ room implementation remains in the private checkout and is not part of this release candidate.
