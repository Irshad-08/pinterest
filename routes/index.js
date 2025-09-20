var express = require("express");
var router = express.Router();
const userModel = require("./users");
const postModel = require("./posts");
const passport = require("passport");
const upload = require("./multer");

const localStrategy = require("passport-local");
passport.use(new localStrategy(userModel.authenticate()));

router.get("/check-username/:username", async (req, res) => {
  const { username } = req.params;
  const user = await userModel.findOne({ username });
  res.json({ available: !user });
});

router.get("/", function (req, res, next) {
  res.render("index", { error: req.flash("error") });
});

router.post("/upload", isLoggedIn, upload.single("file"), async (req, res) => {
  if (!req.file) {
    req.flash(
      "uploadError",
      "Invalid file type or size. Allowed types: jpg, jpeg, png, svg, webp, avif. Max size: 5MB"
    );
    return res.redirect("/profile");
  }

  const user = await userModel.findOne({ username: req.session.passport.user });

  const post = await postModel.create({
    image: req.file.filename,
    text: req.body.text,
    user: user._id,
  });

  await user.posts.push(post._id);
  await user.save();

  res.redirect("/profile");
});

router.post("/register", function (req, res, next) {
  const { username, email, fullname, password } = req.body;

  if (!username || !email || !fullname || !password) {
    req.flash("registerError", "All fields are required");
    return res.redirect("/signup");
  }

  const newUser = new userModel({ username, email, fullname });

  userModel.register(newUser, req.body.password).then(function () {
    passport.authenticate("local")(req, res, function () {
      res.redirect("/profile");
    });
  });
});

router.get("/profile", isLoggedIn, async function (req, res, next) {
  const user = await userModel.findOne({ username: req.session.passport.user }).populate("posts");
  const dpImage = user.dp || "/images/default-dp.jpg";
  const coverImage = user.cover || "/images/default-cover.jpg";

  const uploadError = req.flash("uploadError");
  const coverError = req.flash("coverError");
  const dpError = req.flash("dpError");

  res.render("profile", { user, dpImage, coverImage, uploadError, coverError, dpError });
});

router.get("/signup", function (req, res, next) {
  const registerError = req.flash("registerError");
  res.render("signup", { newErr: registerError });
});

router.post(
  "/login",
  passport.authenticate("local", {
    successRedirect: "/profile",
    failureRedirect: "/",
    failureFlash: true,
  }),
  function (req, res) {}
);

router.get("/logout", function (req, res, next) {
  req.logout(function (err) {
    if (err) {
      return next(err);
    }
    res.redirect("/");
  });
});

function isLoggedIn(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  } else {
    res.redirect("/");
  }
}

router.post("/cover", isLoggedIn, upload.single("file"), async (req, res) => {
  if (!req.file) {
    req.flash(
      "coverError",
      "Invalid file type or size. Allowed types: jpg, jpeg, png, svg, webp, avif. Max size: 5MB"
    );
    return res.redirect("/profile");
  }

  const user = await userModel.findOne({ username: req.session.passport.user });
  user.cover = req.file.filename;
  await user.save();

  res.redirect("/profile");
});

router.post("/dppic", isLoggedIn, upload.single("file"), async (req, res) => {
  if (!req.file) {
    req.flash(
      "dpError",
      "Invalid file type or size. Allowed types: jpg, jpeg, png, svg, webp, avif. Max size: 5MB"
    );
    return res.redirect("/profile");
  }

  const user = await userModel.findOne({ username: req.session.passport.user });
  user.dp = req.file.filename;
  await user.save();

  res.redirect("/profile");
});

router.get("/myposts", isLoggedIn, async function (req, res, next) {
  const user = req.session.passport.user;
  const userId = req.user._id;

  const userPosts = await postModel
    .find({ user: req.user._id })
    .populate("user")
    .sort({ createdAt: -1 });

  const postsWithLikes = userPosts.map((post) => {
    return {
      ...post.toObject(),
      isLikedByCurrentUser: post.likes.includes(userId),
    };
  });

  res.render("feed", { posts: postsWithLikes, user });
});

router.get("/feed", isLoggedIn, async function (req, res, next) {
  const posts = await postModel.find().sort({ createdAt: -1 }).populate("user");
  const user = req.session.passport.user;
  // Check if the current user has liked each post
  const postsWithLikes = posts.map((post) => {
    return {
      ...post.toObject(),
      isLikedByCurrentUser: post.likes.includes(req.user._id),
    };
  });

  res.render("feed", { posts: postsWithLikes, user });
});

router.post("/like/:postId", isLoggedIn, async function (req, res) {
  const postId = req.params.postId;
  const userId = req.user._id;

  let post = await postModel.findById(postId);

  if (!post) {
    return res.status(404).json({ error: "Post not found" });
  }

  const isLiked = post.likes.includes(userId);

  if (isLiked) {
    // Remove user ID from likes array if already liked
    post.likes = post.likes.filter((id) => id.toString() !== userId.toString());
  } else {
    // Add user ID to likes array if not liked
    post.likes.push(userId);
  }

  await post.save();

  const likeCount = post.likes.length;

  res.json({ isLiked: !isLiked, likeCount });
});

router.get("/userprofile/:username", isLoggedIn, async (req, res, next) => {
  const User = require("./users");
  const requestedUsername = req.params.username;
  const loggedInUser = req.user;

  const userProfile = await User.findOne({ username: requestedUsername }).populate("posts");

  if (!userProfile) {
    return res.status(404).send("User not found");
  }

  const isCurrentUser = userProfile._id.equals(loggedInUser._id);

  res.render("userprofile", { user: userProfile, isCurrentUser });
});

router.post("/delete-post", async (req, res) => {
  const { postId } = req.body;

  await postModel.findByIdAndDelete(postId);

  await userModel.updateOne({ posts: postId }, { $pull: { posts: postId } });

  res.json({ success: true, message: "Post deleted successfully" });
});

module.exports = router;
