node tools/bundle.mjs /tmp/dev dev && sed -i -E 's#<meta http-equiv=[^>]*>##; s#<script src="app.js">#<script>window.__dev=1</script><script src="app.js">#' /tmp/dev/index.html
