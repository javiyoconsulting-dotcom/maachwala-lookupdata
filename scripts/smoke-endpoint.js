const { app, pool } = require("../src/server");

const server = app.listen(0, async () => {
  const { port } = server.address();

  try {
    const endpoints = ["/lookup/businesstype", "/lookup/businessregion", "/lookup/getproducts"];

    for (const endpoint of endpoints) {
      const response = await fetch(`http://127.0.0.1:${port}${endpoint}`);
      const body = await response.json();

      console.log(`${endpoint} STATUS=${response.status}`);
      console.log(JSON.stringify(Array.isArray(body) ? body.slice(0, 3) : body, null, 2));

      if (!response.ok) {
        process.exitCode = 1;
      }
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    server.close(async () => {
      await pool.end();
    });
  }
});
