# @bunyaan/payload-multisites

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

- Updated dependencies
  - @bunyaan/payload-realtime@1.0.11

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

- Updated dependencies
  - @bunyaan/payload-realtime@1.0.10

## 1.0.9

### Patch Changes

- Added Asaas logos in public folder

  Added the ability to sepcify a media root folder to re-use the same S3 bucket with several apps and isloating each app in its own folder

  Added a new Plugin 'Payload-Livekit' which add a full integration between Payload nad Livekit

- Updated dependencies
  - @bunyaan/payload-realtime@1.0.9

## 1.0.8

### Patch Changes

- @bunyaan/payload-realtime@1.0.8

## 1.0.7

### Patch Changes

- fix Split Hero bock
- Updated dependencies
  - @bunyaan/payload-realtime@1.0.7

## 1.0.6

### Patch Changes

- Added Asaas SDK

  refine locale system

  Improved Frontend Editor

- Updated dependencies
  - @bunyaan/payload-realtime@1.0.6

## 1.0.5

### Patch Changes

- @bunyaan/payload-realtime@1.0.5

## 1.0.4

### Patch Changes

- fixed asaas plugin exports, fixed ai not connecting in localhost
- Updated dependencies
  - @bunyaan/payload-realtime@1.0.4

## 1.0.3

### Patch Changes

- updated all payload depencencies to v3.97.0 and next to v16.5.3
- Updated dependencies
  - @bunyaan/payload-realtime@1.0.3

## 1.0.2

### Patch Changes

- @bunyaan/payload-realtime@1.0.2

## 1.0.1

### Patch Changes

- separated client and server entry points

  Typescript declarations created

  all peer dependencies standardized

- Updated dependencies
  - @bunyaan/payload-realtime@1.0.1
