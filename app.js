require('dotenv').config();
const express = require('express');
const app = express();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');

// Path to the codes file
const codesFilePath = path.join(__dirname, 'codes.json');
const usedSessions = {}; // In-memory store for used session IDs

// Middleware
app.use(bodyParser.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.post('/create-checkout-session', async (req, res) => {
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: {
            name: 'Your Product Name',
          },
          unit_amount: 100, // Amount in cents ($1.00)
        },
        quantity: 1,
      }],
      mode: 'payment',
      success_url: `${req.protocol}://${req.get('host')}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.protocol}://${req.get('host')}/`,
    });
    res.redirect(303, session.url);
  } catch (err) {
    console.error(err);
    res.status(500).send(err.message);
  }
});

app.get('/success', async (req, res) => {
  const session_id = req.query.session_id;
  if (!session_id) {
    return res.status(400).send('Session ID is missing');
  }

  try {
    // Check if the session has already been processed
    if (usedSessions[session_id]) {
      // Session has been used; inform the user
      res.sendFile(path.join(__dirname, 'views', 'already-used.html'));
      return;
    }

    // Verify the payment session with Stripe
    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (session.payment_status === 'paid') {
      // Synchronously read the codes from the file
      let codesData;
      try {
        const data = fs.readFileSync(codesFilePath, 'utf8');
        codesData = JSON.parse(data);
      } catch (err) {
        console.error(err);
        return res.status(500).send('Error reading codes file');
      }

      let codes = codesData.codes;

      if (!Array.isArray(codes) || codes.length === 0) {
        return res.status(500).send('No codes available');
      }

      // Get the first code
      const code = codes.shift();

      // Synchronously write the updated codes back to the file
      try {
        fs.writeFileSync(codesFilePath, JSON.stringify({ codes: codes }, null, 2));
      } catch (err) {
        console.error(err);
        return res.status(500).send('Error updating codes file');
      }

      // Mark the session as used
      usedSessions[session_id] = true;

      // Render the success page with the code
      res.send(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <title>Payment Successful</title>
          <!-- Google Font -->
          <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700&display=swap" rel="stylesheet">
          <style>
            /* ====== GLOBAL STYLES ====== */
            body {
              margin: 0;
              padding: 0;
              height: 100vh;
              background: radial-gradient(circle at top right, #1a1a1a, #000000);
              font-family: 'Orbitron', sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              position: relative;
              overflow: hidden;
              color: #ffffff;
            }

            /* ====== NEON TEXT STYLES ====== */
            h1 {
              font-size: 3em;
              color: #00ffff;
              text-align: center;
              text-shadow:
                0 0 5px #00ffff,
                0 0 10px #00ffff,
                0 0 20px #00ffff,
                0 0 40px #00ffff,
                0 0 80px #00ffff;
              margin-bottom: 20px;
              animation: neonGlow 1.5s ease-in-out infinite alternate;
            }

            h2 {
              font-size: 2em;
              color: #ff00ff;
              text-align: center;
              text-shadow:
                0 0 5px #ff00ff,
                0 0 10px #ff00ff,
                0 0 20px #ff00ff,
                0 0 40px #ff00ff,
                0 0 80px #ff00ff;
              margin: 20px 0;
              animation: neonGlowMagenta 1.5s ease-in-out infinite alternate;
            }

            p {
              font-size: 1.2em;
              text-align: center;
              color: #ffffff;
              text-shadow:
                0 0 5px #ffffff,
                0 0 10px #ffffff,
                0 0 20px #ffffff;
            }

            /* ====== BUTTON STYLES ====== */
            .button {
              padding: 15px 40px;
              font-size: 1.5em;
              color: #ffffff;
              background: linear-gradient(45deg, #ff00ff, #00ffff);
              border: none;
              border-radius: 50px;
              cursor: pointer;
              box-shadow:
                0 0 5px #ff00ff,
                0 0 10px #ff00ff,
                0 0 20px #ff00ff,
                0 0 40px #00ffff,
                0 0 80px #00ffff;
              transition: transform 0.2s, box-shadow 0.3s;
              display: block;
              margin: 30px auto 0 auto;
              text-decoration: none;
              text-align: center;
            }

            .button:hover {
              transform: scale(1.05);
              box-shadow:
                0 0 10px #ff00ff,
                0 0 20px #ff00ff,
                0 0 30px #ff00ff,
                0 0 50px #00ffff,
                0 0 100px #00ffff;
            }

            .button:active {
              transform: scale(0.95);
              box-shadow:
                0 0 3px #ff00ff,
                0 0 6px #ff00ff,
                0 0 12px #ff00ff,
                0 0 24px #00ffff,
                0 0 48px #00ffff;
            }

            /* ====== ANIMATED BACKGROUND ELEMENTS ====== */
            .background-element {
              position: absolute;
              border-radius: 50%;
              opacity: 0.1;
              animation: float 20s infinite linear;
            }

            .background-element.one {
              width: 200px;
              height: 200px;
              background: #ff00ff;
              top: -50px;
              left: -50px;
              animation-duration: 25s;
            }

            .background-element.two {
              width: 150px;
              height: 150px;
              background: #00ffff;
              bottom: -30px;
              right: -30px;
              animation-duration: 30s;
            }

            /* ====== KEYFRAMES ====== */
            @keyframes neonGlow {
              from {
                text-shadow:
                  0 0 5px #00ffff,
                  0 0 10px #00ffff,
                  0 0 20px #00ffff,
                  0 0 40px #00ffff,
                  0 0 80px #00ffff;
              }
              to {
                text-shadow:
                  0 0 10px #00ffff,
                  0 0 20px #00ffff,
                  0 0 30px #00ffff,
                  0 0 60px #00ffff,
                  0 0 120px #00ffff;
              }
            }

            @keyframes neonGlowMagenta {
              from {
                text-shadow:
                  0 0 5px #ff00ff,
                  0 0 10px #ff00ff,
                  0 0 20px #ff00ff,
                  0 0 40px #ff00ff,
                  0 0 80px #ff00ff;
              }
              to {
                text-shadow:
                  0 0 10px #ff00ff,
                  0 0 20px #ff00ff,
                  0 0 30px #ff00ff,
                  0 0 60px #ff00ff,
                  0 0 120px #ff00ff;
              }
            }

            @keyframes float {
              from {
                transform: translate(0, 0);
              }
              to {
                transform: translate(100px, 100px);
              }
            }

            /* ====== RESPONSIVE DESIGN ====== */
            @media (max-width: 600px) {
              h1 {
                font-size: 2em;
              }

              h2 {
                font-size: 1.5em;
              }

              .button {
                padding: 10px 30px;
                font-size: 1.2em;
              }

              .background-element.one {
                width: 100px;
                height: 100px;
                top: -30px;
                left: -30px;
              }

              .background-element.two {
                width: 80px;
                height: 80px;
                bottom: -20px;
                right: -20px;
              }
            }
          </style>
        </head>
        <body>
          <!-- Animated Background Elements -->
          <div class="background-element one"></div>
          <div class="background-element two"></div>

          <!-- Main Content -->
          <div class="content">
            <h1>Thank You for Your Purchase!</h1>
            <p>Your code is:</p>
            <h2>${code}</h2>
            <p>Please save this code; it will not be displayed again. PLEASE READ CAREFULLY!!! MAKE SURE TO SAVE YOUR CONTENT TO YOUR DEVICE BY CLICKING THE DOWNLOAD ICON WITHIN YOUR BROWSER SETTINGS.</p>
            <a href="/" class="button">BUY ANOTHER CODE</a>
          </div>
        </body>
        </html>
      `);
    } else {
      res.status(400).send('Payment not successful');
    }
  } catch (err) {
    console.error(err);
    res.status(500).send(err.message);
  }
});

// Start Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
