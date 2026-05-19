const deploy = require('./deploy-commands'); // 👈 Removed the extra "/src"

async function start() {
    await deploy();   
    require('./index'); // 👈 Removed the extra "/src"
}

start();