export default {
 testMatch:'**/*.spec.js',
 use:{baseURL:process.env.LIVE||'http://127.0.0.1:4192/seat-sweep/',channel:process.env.CI?undefined:'chrome',viewport:{width:375,height:810},launchOptions:{args:['--mute-audio']}},
 webServer:process.env.LIVE?undefined:{command:'node server.js',port:4192}
}
