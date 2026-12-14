# The exact Node CI runs (#990, shyden-labs/repo-template#143). Pinned by
# digest beside its version; Dependabot's docker ecosystem opens one pull
# request per Node release, and .github/actions/setup-node reads the version.
FROM node:26.15.0@sha256:dbb2466ce9312874d6fb2e7424c0b85a11ba3da17d1c322d0760c78c47d031ff
# Never root (SonarCloud S6471, #1277): `node` is the image's own unprivileged
# user. Nothing builds this file today; it pins the version.
USER node
