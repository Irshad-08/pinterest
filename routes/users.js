const mongoose = require("mongoose");
const plm = require("passport-local-mongoose");

mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/pinterest");

const userSchema = new mongoose.Schema({
  username: {
    type: String,
  },
  password: {
    type: String,
  },
  posts: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
    },
  ],
  dp: {
    type: String,
  },
  cover: {
    type: String,
  },
  email: {
    type: String,
  },
  fullname: {
    type: String,
  },
});

userSchema.plugin(plm);

module.exports = mongoose.model("User", userSchema);
