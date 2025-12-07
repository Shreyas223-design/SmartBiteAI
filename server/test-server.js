const express = require('express');
try {
    const app = express();
    console.log('✅ Express initialized');
    const server = require('http').createServer(app);
    console.log('✅ HTTP Server created');
    server.listen(5001, () => {
        console.log('✅ Server listening on 5001');
        process.exit(0);
    });
} catch (e) {
    console.error('❌ Crash:', e);
}
