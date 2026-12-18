# The exact Node CI runs (#990, shyden-labs/repo-template#143). Pinned by
# digest beside its version; Dependabot's docker ecosystem opens one pull
# request per Node release, and .github/actions/setup-node reads the version.
FROM node:26.15.1@sha256:f7efbd697621b9f37c18767f5e02f116b2301818fb967b56ee7c049fa5d64be4
# Never root (SonarCloud S6471, #1277): `node` is the image's own unprivileged
# user. Nothing builds this file today; it pins the version.
USER node
