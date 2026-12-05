const res = await fetch('http://localhost:3001/treasury/execute', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Operator-Token': process.env.OPERATOR_TOKEN || 'hiagent-operator-dev-token'
  },
  body: JSON.stringify({
    jobId: 'HA-1047',
    target: '0.0.19264',
    amountUnits: '100000000'
  })
});
console.log('HTTP', res.status);
console.log(JSON.stringify(await res.json(), null, 2));
