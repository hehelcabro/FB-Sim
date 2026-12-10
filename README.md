# Freight Desk

A browser multiplayer brokerage game for 1–8 players. Every broker sees the same board, and each may quote one load per round. Lowest quote at or below the hidden outside offer wins. Equal winning quotes break randomly. All rates, carrier options, and outcomes are fictional game data.

## Launch on Render

1. Unzip the download. Create a GitHub repository and upload the extracted files and folders. The repository root should contain render.yaml, package.json, server.js and the public folder.
2. Open https://dashboard.render.com and choose **New → Blueprint**. Connect the repository and deploy the Blueprint. The configuration requests one free Node web service.
3. When the service is live, open its onrender.com URL. Enter your desk name, pick a shift length, and create a room. Use **Copy invite** to share the join link with coworkers. They can also enter the six-character code from the home screen.
4. Once everyone appears under Broker desks, click **Start shift**. Each person plays in their own browser. Refreshing the same tab restores the desk.

Manual alternative: create a Render **Web Service** from the repository, choose Node, set the build command to `node --check server.js` and start command to `node server.js`. The app listens on Render's PORT automatically.

## Play

Each round has a 75-second quote window and a 45-second dispatch window. Both advance early when every relevant desk acts. Shipper budgets are ceilings. An outside desk can still undercut your quote. A market change alters estimated truck costs. Book at ask, or try a counter at roughly 6% off rounded to $10. Counters succeed 55% of the time. A decline adds $120 to the original ask. Late delivery deducts $250. The highest cumulative gross profit wins, with ties shared.

An idle broker passes at the quote deadline. An uncovered award automatically books the regular carrier at the dispatch deadline. Round recaps last 18 seconds unless the host advances sooner. After the shift, start a new room for a rematch.

## Local play

Install Node.js 22 or later, open a terminal in the extracted folder, and run `node server.js`. Visit http://localhost:3000. No dependencies or API keys are required. Run `node --test` for the game rules tests.

## Hosting behavior

Use a single service instance. Rooms live in server memory. A service restart, redeploy, or sleep clears active games and results. Rooms with no activity expire after two hours. The room code admits players until the shift starts. A player token is stored in the browser tab for refresh recovery.

