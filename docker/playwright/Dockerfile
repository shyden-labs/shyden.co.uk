# The image CI's browser jobs run in (#431, #454). Pinned by digest beside
# its version; Dependabot's docker ecosystem keeps it current, and
# scripts/playwright-image.mjs uses it whenever its version is the installed
# @playwright/test's (and resolves that version's digest when it is not).
FROM mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5
# Never root (SonarCloud S6471, #1277): `pwuser` is the image's own
# unprivileged user. Nothing builds this file; it pins the image.
USER pwuser
