# Freight Desk

Extract the ZIP and upload all the loose files together at the root of the GitHub repository connected to fb-sim. Commit to the branch Render deploys. In the existing Render Node Web Service leave Root Directory blank, use npm start as the start command and /health as the health check. The previous node server.js start command is also supported. Select Manual Deploy → Deploy latest commit if auto-deploy is off. After startup the log prints Freight Desk listening on port followed by the assigned port. For a new service use New → Blueprint and select the repo.

Local play: run npm start with Node 22 installed, then open http://localhost:3000. No additional packages are required.

Each round has a 90-second quote window and a 45-second dispatch window. Both advance early when every relevant desk acts. Shipper budgets are ceilings. An outside desk can still undercut your quote. A market change alters estimated truck costs. Book at ask, or try a counter at roughly 6% off rounded to $10. Counters succeed 55% of the time. A decline adds $120 to the original ask. Late delivery deducts $250. The highest cumulative gross profit wins, with ties shared.

An idle broker passes at the quote deadline. An uncovered award automatically books the regular carrier at the dispatch deadline. Round recaps last 18 seconds unless the host advances sooner. After the shift, start a new room for a rematch.

Create a room and copy the invite link. Up to eight desks can join before the host starts. Rooms and results reset when the server restarts.

## CPU desks and shipper accounts

Add up to seven CPU opponents in the lobby and mix Rookie, Regular, and Veteran desks. They compete for spot loads, prospect their own customers and book trucks. Leave seats open for coworkers. Try an eight-round shift for account development.

Before quoting, open Shipper pipeline. Ask one prospect about their freight. Next round, match your follow-up to the lane issue they described. That opens a private trial tender immediately. Deliver it on time for recurring business. A late trial sends the customer back to follow-up; a late preferred load puts the account back on trial. Each broker’s accounts and ledger last for the shift.

Dock delay risk is displayed before quoting. Dispatch support costs $45 per booked load and secures reimbursement for any $180 detention payment. The load ledger separates carrier buy, late fee, detention, reimbursement and support. Rates, probabilities and service terms are fictional gameplay settings.
