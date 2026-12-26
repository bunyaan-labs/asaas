# @bunyaan/payload-livekit

## 1.0.11

### Patch Changes

- fix issue admin cannot set custom theme colors

  make it clearly what semantic colors the admin is setting

  fixed redirect to correct website when connecting to Stripe Express

  addressed a reported security issue in realtime plugin

  set transactions to off in payload better auth database adapter

  Moved LiveKit server credentials out of .env into LiveKit Settings and added the 2-mode Modes with a Bunyaan Managed Service

  do not display any tiers for managed services, show only coming soon

  added icons for livekit collections

  group Livkit plugin Global settings with the other collections

## 1.0.10

### Patch Changes

- \- updated Eslint to version 10.0

  \- Added Stripe Express dual feature to enable admin switch their Stripe Express connected acocunts between test and live modes

  \- show the Bunyaan Express platform fee clearly in the admin panel

  \- removed seeding from create-asaas-app and add seeding pages button in admin panel

  \- added seed products, posts and services to website status

  \- append any user related page with my- to differentiate them clearly from other pages

  \- keep the seeding sample data at the bottom of the site status page

  \- organised the page slugs tab

  \- split dev and build commands for each app inside dev folder

  \- tightened all Dockerfiles so each dev app installs, builds, copies, and runs only itself, Also added the missin multisite plugin

## 1.0.9

### Patch Changes

- Added Asaas logos in public folder

  Added the ability to sepcify a media root folder to re-use the same S3 bucket with several apps and isloating each app in its own folder

  Added a new Plugin 'Payload-Livekit' which add a full integration between Payload nad Livekit
