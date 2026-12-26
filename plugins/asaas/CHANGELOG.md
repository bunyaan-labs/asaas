# @bunyaan/asaas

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
  - @bunyaan/ui@1.0.11
  - @bunyaan/payload-ai@1.0.11
  - @bunyaan/payload-categorization@1.0.11
  - @bunyaan/payload-frontend-editor@1.0.11
  - @bunyaan/payload-gamifications@1.0.11
  - @bunyaan/payload-livekit@1.0.11
  - @bunyaan/payload-marketing@1.0.11
  - @bunyaan/payload-multisites@1.0.11
  - @bunyaan/payload-realtime@1.0.11
  - @bunyaan/payload-social@1.0.11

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
  - @bunyaan/ui@1.0.10
  - @bunyaan/payload-ai@1.0.10
  - @bunyaan/payload-categorization@1.0.10
  - @bunyaan/payload-frontend-editor@1.0.10
  - @bunyaan/payload-gamifications@1.0.10
  - @bunyaan/payload-livekit@1.0.10
  - @bunyaan/payload-marketing@1.0.10
  - @bunyaan/payload-multisites@1.0.10
  - @bunyaan/payload-realtime@1.0.10
  - @bunyaan/payload-social@1.0.10

## 1.0.9

### Patch Changes

- Added Asaas logos in public folder

  Added the ability to sepcify a media root folder to re-use the same S3 bucket with several apps and isloating each app in its own folder

  Added a new Plugin 'Payload-Livekit' which add a full integration between Payload nad Livekit

- Updated dependencies
  - @bunyaan/ui@1.0.9
  - @bunyaan/payload-ai@1.0.9
  - @bunyaan/payload-categorization@1.0.9
  - @bunyaan/payload-frontend-editor@1.0.9
  - @bunyaan/payload-gamifications@1.0.9
  - @bunyaan/payload-livekit@1.0.9
  - @bunyaan/payload-marketing@1.0.9
  - @bunyaan/payload-multisites@1.0.9
  - @bunyaan/payload-realtime@1.0.9
  - @bunyaan/payload-social@1.0.9

## 1.0.8

### Patch Changes

- Exclude EditableBackground fields from settings popup, Preserve group field hierarchy instead of flattenin

  use frontend editor on newsletter unsubscribe block fields

  allow AsaasButton to have editable label by default

  show conditional fields in FEE settings popup

  give different colors to the groups items to make them visually clear

  show ghost Asaas Button with no labels when editing mode is active

  fixed issue some buttons are still invisible in edit mode

  find an anchor element when enabling or disabling edit mode to keep scroll position

  by default close top level drawers and show sub-levels in Frontend Editor settings popup

  always render pen to edit the text next to the text

  fixed the scrolling issue cleanly, now scroll stays fixed when enabling or disabling edit mode

  added ability to live preview settings changes in frontend editor

  allow in place text editing for frontend editor

  added the ability to use image in the frontend editor from the exiting upload collection

  fixed mongo-in-memory not working in the scafoldded create-asaas-app

  fixed the testimonials collection in social plugin is disabled

  improved product and variations thumbnail size in admin panel

  fixed admin panel responsiveness issue for screen less than 1440px

  group auth blocks together

  add admin paths protection if no user is signed it, use optional env variable to restrict access to admin login or signup pages

  add admin paths protection if no user is signed it, use optional env variable to restrict access to admin login or signup pages

  fixed tracking visitor device type in Asaas analytics

  fixed broken unit tests

  remove redundent documentation files in multisite demo app

  added missing master prompt file

  update readme files

- Updated dependencies
  - @bunyaan/ui@1.0.8
  - @bunyaan/payload-ai@1.0.8
  - @bunyaan/payload-categorization@1.0.8
  - @bunyaan/payload-frontend-editor@1.0.8
  - @bunyaan/payload-gamifications@1.0.8
  - @bunyaan/payload-marketing@1.0.8
  - @bunyaan/payload-realtime@1.0.8
  - @bunyaan/payload-social@1.0.8
  - @bunyaan/payload-multisites@1.0.8

## 1.0.7

### Patch Changes

- fix Split Hero bock
- Updated dependencies
  - @bunyaan/ui@1.0.7
  - @bunyaan/payload-ai@1.0.7
  - @bunyaan/payload-categorization@1.0.7
  - @bunyaan/payload-frontend-editor@1.0.7
  - @bunyaan/payload-gamifications@1.0.7
  - @bunyaan/payload-marketing@1.0.7
  - @bunyaan/payload-multisites@1.0.7
  - @bunyaan/payload-realtime@1.0.7
  - @bunyaan/payload-social@1.0.7

## 1.0.6

### Patch Changes

- Added Asaas SDK

  refine locale system

  Improved Frontend Editor

- Updated dependencies
  - @bunyaan/ui@1.0.6
  - @bunyaan/payload-ai@1.0.6
  - @bunyaan/payload-categorization@1.0.6
  - @bunyaan/payload-frontend-editor@1.0.6
  - @bunyaan/payload-gamifications@1.0.6
  - @bunyaan/payload-marketing@1.0.6
  - @bunyaan/payload-multisites@1.0.6
  - @bunyaan/payload-realtime@1.0.6
  - @bunyaan/payload-social@1.0.6

## 1.0.5

### Patch Changes

- add docker image, allow seeding from interactive script, add resilience of static page generations fail
  - @bunyaan/payload-ai@1.0.5
  - @bunyaan/payload-categorization@1.0.5
  - @bunyaan/payload-frontend-editor@1.0.5
  - @bunyaan/payload-gamifications@1.0.5
  - @bunyaan/payload-marketing@1.0.5
  - @bunyaan/payload-multisites@1.0.5
  - @bunyaan/payload-realtime@1.0.5
  - @bunyaan/payload-social@1.0.5

## 1.0.4

### Patch Changes

- fixed asaas plugin exports, fixed ai not connecting in localhost
- Updated dependencies
  - @bunyaan/payload-ai@1.0.4
  - @bunyaan/payload-categorization@1.0.4
  - @bunyaan/payload-frontend-editor@1.0.4
  - @bunyaan/payload-gamifications@1.0.4
  - @bunyaan/payload-marketing@1.0.4
  - @bunyaan/payload-multisites@1.0.4
  - @bunyaan/payload-realtime@1.0.4
  - @bunyaan/payload-social@1.0.4

## 1.0.3

### Patch Changes

- updated all payload depencencies to v3.97.0 and next to v16.5.3
- Updated dependencies
  - @bunyaan/payload-ai@1.0.3
  - @bunyaan/payload-categorization@1.0.3
  - @bunyaan/payload-frontend-editor@1.0.3
  - @bunyaan/payload-gamifications@1.0.3
  - @bunyaan/payload-marketing@1.0.3
  - @bunyaan/payload-multisites@1.0.3
  - @bunyaan/payload-realtime@1.0.3
  - @bunyaan/payload-social@1.0.3

## 1.0.2

### Patch Changes

- fixed pacckage versions, properly exprt types from Asaas, fixes to UI blocks and richtext editor blocks
- Updated dependencies
  - @bunyaan/payload-ai@1.0.2
  - @bunyaan/payload-categorization@1.0.2
  - @bunyaan/payload-gamifications@1.0.2
  - @bunyaan/payload-marketing@1.0.2
  - @bunyaan/payload-social@1.0.2
  - @bunyaan/payload-frontend-editor@1.0.2
  - @bunyaan/payload-multisites@1.0.2
  - @bunyaan/payload-realtime@1.0.2

## 1.0.1

### Patch Changes

- separated client and server entry points

  Typescript declarations created

  all peer dependencies standardized

- Updated dependencies
  - @bunyaan/payload-ai@1.0.1
  - @bunyaan/payload-categorization@1.0.1
  - @bunyaan/payload-frontend-editor@1.0.1
  - @bunyaan/payload-gamifications@1.0.1
  - @bunyaan/payload-marketing@1.0.1
  - @bunyaan/payload-multisites@1.0.1
  - @bunyaan/payload-realtime@1.0.1
  - @bunyaan/payload-social@1.0.1
