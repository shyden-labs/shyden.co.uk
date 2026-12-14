# The image CI's browser jobs run in (#431, #454). Pinned by digest beside
# its version; Dependabot's docker ecosystem keeps it current, and
# scripts/playwright-image.mjs uses it whenever its version is the installed
# @playwright/test's (and resolves that version's digest when it is not).
FROM mcr.microsoft.com/playwright:v1.66.0-noble@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe
# Never root (SonarCloud S6471, #1277): `pwuser` is the image's own
# unprivileged user. Nothing builds this file; it pins the image.
USER pwuser
