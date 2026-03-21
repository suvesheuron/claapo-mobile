const os = require('os');
const ifaces = os.networkInterfaces();
Object.keys(ifaces).forEach(name => {
  ifaces[name].forEach(i => {
    if (i.family === 'IPv4' && !i.internal) {
      console.log(name + ': ' + i.address);
    }
  });
});
