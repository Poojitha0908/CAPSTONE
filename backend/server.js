import exp from "express";
import { connect } from "mongoose";
import { config } from "dotenv";
import { userRoute } from "./APIs/UserApi.js";
import cookieParser from "cookie-parser";
import { adminRoute } from "./APIs/AdminApi.js";
import { authorRoute } from "./APIs/AuthorApi.js";
import { commonRouter } from "./APIs/CommonApi.js";
import cors from "cors";

config(); //process.env

// Validate required environment variables
const requiredEnvVars = ["DB_URL", "PORT", "JWT_SECRET"];
const missingEnvVars = requiredEnvVars.filter((varName) => !process.env[varName]);

if (missingEnvVars.length > 0) {
  console.error("======================================================================");
  console.error("❌ CRITICAL ERROR: Missing Required Environment Variables!");
  console.error(`Missing: ${missingEnvVars.join(", ")}`);
  console.error("----------------------------------------------------------------------");
  console.error("👉 For Local Development:");
  console.error("   1. Create a '.env' file in the 'backend' directory.");
  console.error("   2. Copy the template from 'backend/.env.example'.");
  console.error("   3. Populate the variables (especially DB_URL and PORT).");
  console.error("----------------------------------------------------------------------");
  console.error("👉 For Render Deployment:");
  console.error("   1. Go to your Render Dashboard.");
  console.error("   2. Select your Web Service.");
  console.error("   3. Go to the 'Environment' tab.");
  console.error("   4. Add the following Environment Variables:");
  missingEnvVars.forEach((varName) => {
    let exampleVal = "value";
    if (varName === 'PORT') exampleVal = '4000';
    else if (varName === 'DB_URL') exampleVal = 'mongodb+srv://username:password@cluster.mongodb.net/blogapp';
    else if (varName === 'JWT_SECRET') exampleVal = 'super_secure_random_secret_key';
    console.error(`      - Key: ${varName} (e.g. ${exampleVal})`);
  });
  console.error("======================================================================");
  
  // Wait 100ms to allow logs to flush to output streams before exiting
  setTimeout(() => {
    process.exit(1);
  }, 100);
}


//Create express application
const app = exp();
app.set("trust proxy", 1);
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "https://capstone-roan-nu.vercel.app",
    credentials: true,
  })
);
//add body parser middleware
app.use(exp.json());
//add cookie parser middleware
app.use(cookieParser());

//connect APIs
app.use("/user-api", userRoute);
app.use("/author-api", authorRoute);
app.use("/admin-api", adminRoute);
app.use("/common-api", commonRouter);

//connect to db
const connectDB = async () => {
  try {
    await connect(process.env.DB_URL);
    console.log("DB connection success");

    //start http server
    app.listen(process.env.PORT, () => console.log(`server started on port ${process.env.PORT}`));
  } catch (err) {
    console.error("❌ DB Connection Error:", err);
    
    // Wait 100ms to allow logs to flush to output streams before exiting
    setTimeout(() => {
      process.exit(1);
    }, 100);
  }
};

connectDB();

//dealing with invalid path
app.use((req, res, next) => {
  console.log(req.url);
  res.json({ message: `${req.url} is invalid path` });
});

//error handling middleware
app.use((err, req, res, next) => {

  console.log("Error name:", err.name);
  console.log("Error code:", err.code);
  console.log("Full error:", err);

  // mongoose validation error
  if (err.name === "ValidationError") {
    return res.status(400).json({
      message: "error occurred",
      error: err.message,
    });
  }

  // mongoose cast error
  if (err.name === "CastError") {
    return res.status(400).json({
      message: "error occurred",
      error: err.message,
    });
  }

  const errCode = err.code ?? err.cause?.code ?? err.errorResponse?.code;
  const keyValue = err.keyValue ?? err.cause?.keyValue ?? err.errorResponse?.keyValue;

  // duplicate key error (MongoDB)
  if (errCode === 11000 && keyValue) {
    const field = Object.keys(keyValue)[0];
    const value = keyValue[field];

    return res.status(409).json({
      message: "error occurred",
      error: `${field} "${value}" already exists`,
    });
  }

  // custom errors
  if (err.status) {
    return res.status(err.status).json({
      message: "error occurred",
      error: err.message,
    });
  }

  // default server error
  res.status(500).json({
    message: "error occurred",
    error: "Server side error",
  });

});