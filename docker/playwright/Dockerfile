# The image CI's browser jobs run in (#431, #454). Pinned by digest beside
# its version; Dependabot's docker ecosystem keeps it current, and
# scripts/playwright-image.mjs uses it whenever its version is the installed
# @playwright/test's (and resolves that version's digest when it is not).
FROM mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199
# Never root (SonarCloud S6471, #1277): `pwuser` is the image's own
# unprivileged user. Nothing builds this file; it pins the image.
USER pwuser
