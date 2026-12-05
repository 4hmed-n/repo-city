# Requirements Document

## Introduction
repo-city is a static web app that renders public GitHub repositories as 3D cities and compares two of them.

## Glossary
- **App**: the repo-city web application
- **Snapshot**: the file list of one repository at its default branch
- **District**: the ground area for one directory
- **Building**: the 3D box for one file
- **Blob SHA**: Git's content hash for a file

## Requirements

### Requirement 1: Repository input
**User Story:** As a visitor, I want to type a repository name, so that I can see its city.
#### Acceptance Criteria
1. WHEN the user submits `owner/repo` THEN the App SHALL load that repository.
2. WHEN the user submits a `https://github.com/owner/repo` URL THEN the App SHALL extract owner and repo.
3. IF the input is invalid THEN the App SHALL show an error and make no network request.
4. WHILE loading, the App SHALL show a loading message and disable the submit button.

### Requirement 2: Fetching and errors
**User Story:** As a visitor, I want clear errors, so that I know what to do.
#### Acceptance Criteria
1. The App SHALL use at most 2 GitHub REST requests per uncached repository, without authentication.
2. IF the repository does not exist or is private THEN the App SHALL say it was not found or is not public.
3. IF the rate limit is reached THEN the App SHALL show the local time when it resets, when GitHub provides it.
4. IF the repository is empty THEN the App SHALL say it has no files.
5. IF the network fails or GitHub returns another error THEN the App SHALL show a message and allow retry.
6. IF GitHub marks the tree as truncated THEN the App SHALL warn that the city is incomplete.

### Requirement 3: Caching
**User Story:** As a visitor, I want repeat views to be instant, so that I save rate limit.
#### Acceptance Criteria
1. WHEN a repository loads successfully THEN the App SHALL cache the Snapshot in localStorage for 1 hour.
2. WHEN a fresh cache entry exists THEN the App SHALL make no network request for it.
3. IF localStorage is unavailable, full or corrupt THEN the App SHALL continue working without cache.

### Requirement 4: City visualization
**User Story:** As a developer, I want files shown as buildings, so that I can see the repository's shape.
#### Acceptance Criteria
1. The App SHALL create one District per directory and one Building per file.
2. The App SHALL set Building height from the logarithm of file size.
3. The App SHALL color Buildings by file extension and show a legend.
4. The App SHALL produce the same layout for the same Snapshot.
5. IF a repository has more than 5000 files THEN the App SHALL render the 5000 largest and show a warning with the total.
6. The App SHALL render all Buildings of one repository with one InstancedMesh.

### Requirement 5: Interaction
**User Story:** As a developer, I want to inspect buildings, so that I can find files.
#### Acceptance Criteria
1. The App SHALL support orbit, pan and zoom.
2. WHEN the pointer is over a Building THEN the App SHALL show its path and size.
3. WHEN the user clicks a Building without dragging THEN the App SHALL move the camera to focus it.
4. WHEN the user presses the reset button THEN the App SHALL frame all cities.

### Requirement 6: Compare two repositories
**User Story:** As a developer, I want to compare two repositories, so that I can see how they differ.
#### Acceptance Criteria
1. WHEN a second repository is submitted THEN the App SHALL show both cities side by side with name labels and the same height scale.
2. The App SHALL show for each repository: file count, total size and top 5 extensions.
3. WHERE difference color mode is selected, the App SHALL mark each file as identical (same path and Blob SHA), changed (same path, different Blob SHA) or unique.
4. The App SHALL compute differences on the full file lists, before the 5000 cap.
5. IF only one repository loads THEN the App SHALL show it and report the error for the other.

### Requirement 7: Shareable link
**User Story:** As a visitor, I want a link to my view, so that I can share it.
#### Acceptance Criteria
1. WHEN repositories are loaded THEN the App SHALL put them in the URL as `?a=owner/repo&b=owner/repo`.
2. WHEN the App opens with valid parameters THEN the App SHALL load them.

### Requirement 8: Non-functional
**User Story:** As a visitor, I want a fast, safe and accessible app, so that anyone can use it.
#### Acceptance Criteria
1. Performance: the App SHALL render a 5000-building city above 30 fps on a mid-range laptop.
2. Security: the App SHALL treat all GitHub data and URL parameters as untrusted text and ship a Content-Security-Policy.
3. Accessibility: the App SHALL provide labelled inputs, keyboard operation of all form controls and buttons, visible focus, an `aria-live` status area, text contrast of at least 4.5:1, and a text summary of each loaded repository.
4. Usability: the App SHALL be usable at 375 px width.
5. Scalability and availability: the App SHALL be static files with no server of its own.
6. Maintainability: the App SHALL keep `src/core` free of DOM, three.js and network code.
7. Quality: the App SHALL run with no console errors in the success path.
8. Compatibility: the App SHALL work in current Chrome, Edge and Firefox with WebGL2, and show a message if WebGL is unavailable.

## Business rules
- Only public repositories. Never ask for a token.
- Submodules (tree entries of type `commit`) and directories are not files.
- Repository names that GitHub redirects are shown under the name GitHub returns.

## Personas
- **Sara, new contributor:** wants to find where the big parts of a codebase are.
- **Omar, recruiter:** has 60 seconds; opens a shared link and expects it to just work.
