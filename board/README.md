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

Then add `wss://your.address/board` in Nek.uno under Settings, "Your own notice boards", or put it at the top of `RELAYS` in
`src/board.js` for everybody who opens your copy.
