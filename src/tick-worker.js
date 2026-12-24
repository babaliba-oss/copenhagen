// ?bg (main.js): a steady tick for a hidden tab, where no animation frame comes and the page's own timers run once a second.
setInterval(()=>postMessage(0),33);
