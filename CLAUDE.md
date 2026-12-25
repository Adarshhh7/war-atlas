# War Atlas: project memory
Read this first in every session. Update it with every change.

## Goal
A public website: click any country to see its published military strength, equipment photos, special forces and human situation; click a second country to run a virtual war. Data must be as current as public sources allow.

## Rules
- One small change = one commit = one push.
- Every number shows its source and date. Never invent a number. Mark estimates.
- The war is a simulation, never a prediction. Always show the human cost beside the military result.
- Public, open sources only. No live troop positions, no home addresses, no named private people.
- Armed groups are listed by who designates them, across all ideologies. Never tie a group to a religion's followers.
- No build step. Plain ES modules, D3, open map data.

## Plan
- [x] 1 Project memory and repository
- [x] 2 Data: forces, alliances, equipment, armed groups
- [x] 3 War simulator with tests
- [x] 4 Live sources and scheduled refresh
- [x] 5 Globe and flat map, country page, war room, human impact
- [x] 6 Tested in a browser, private preview published
- [ ] 7 Public website on GitHub Pages (needs owner to approve a public repository)

## Ideas from the owner (add here, finish the current step first)
- Education, students, hospitals, shelters, mental health, medicine, resources
- Armed groups designated as terrorist, in their own section
- Photos of jets, tanks, submarines and special forces
- Realistic 3D Earth, moving jets and missiles, interceptions and blasts (js/globe.js)
- Few words, picture first. It must not look machine-made.
- News section: the same story told by outlets in different countries
- Shelters and safety advice; effect on air, water, land and food
- Google's own 3D map: needs the owner's paid Google Maps key, so not used

## Known limits
- Tank, jet and submarine counts are published about once a year.
- Some multirole jets are counted by the source as attack aircraft, so a few countries show 0 fighters.
- Real submarines and combat jets hide their positions, so the battle is an illustration, never tracking.
- Sleeper cells: no reliable public data exists, so they are not shown.

## Decisions
- GitHub Actions refreshes data every 6 hours and saves photos in img/, each with a credit link. GDELT limits requests, so a visitor's browser also asks for headlines.
- The simulator is calibrated against Russia-Ukraine only. Keep that test passing.
- Repository is private until the owner says to make it public. GitHub Pages on a free plan needs a public repository.
