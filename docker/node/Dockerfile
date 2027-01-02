# The exact Node CI runs (#990, shyden-labs/repo-template#143). Pinned by
# digest beside its version; Dependabot's docker ecosystem opens one pull
# request per Node release, and .github/actions/setup-node reads the version.
FROM node:26.15.1@sha256:92161bd46fb90ae229ff170d73c37f231bb152f52d2264b72b8ac5d00c760f21
# Never root (SonarCloud S6471, #1277): `node` is the image's own unprivileged
# user. Nothing builds this file today; it pins the version.
USER node
