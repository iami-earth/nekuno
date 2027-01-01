# A notice board of your own

Two phones need one place where they can leave a sealed note for each other. Nek.uno uses about twenty public ones, and this
folder is a small one that anybody can run. It takes only the notes that Nek.uno writes, it cannot read them, it writes down no
addresses, and every note goes when its date comes.

    npm install
    PORT=3127 STORE=/var/lib/nekuno-board/notes.jsonl node board/server.mjs

Put https in front of it. With nginx:

    location = /board {
        access_log off;
        proxy_pass http://127.0.0.1:3127;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 300s;
    }

It can also ring browsers that are closed (Web Push, always without content). For that it makes a key pair on the first start and
keeps it beside the notes (`notes.key.json`, `notes.bells.json`): **keep both files when you move the board**, or people have to say
yes to notifications again. It has to be allowed to reach the push services (fcm.googleapis.com, web.push.apple.com,
updates.push.services.mozilla.com, *.notify.windows.com). `CONTACT=https://your.address/` tells them who is ringing. `RING=0`
switches it off.

When the disk is full the board goes on from memory, says so in its log, and writes everything down again as soon as there is room.

Then add `wss://your.address/board` in Nek.uno under Settings, "Your own notice boards", or put it at the top of `RELAYS` in
`src/board.js` for everybody who opens your copy.
