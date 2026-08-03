const dns = require("dns");
dns.setServers(["8.8.8.8"]);
require('dotenv').config()
const config=require('./config.json')
const mongoose=require('mongoose')
mongoose.connect(config.connectionString);
const express=require('express')
const app=express()
const cors=require("cors")
const jwt=require('jsonwebtoken')
const { authenticateToken}=require('./utilities');
const { error } = require("console");
const Usr=require('./models/user.model')
const Note=require('./models/note.model')
app.use(express.json())
app.use(cors({
    origin:"*",
}))

//create Account
app.post("/create-account",async(req,res)=>{
    const {fullname,email,password}=req.body;
    if(!fullname){
        return res.status(400).json({error:true,message:"Full name is required"});
    }
    if(!email){
     return res.status(400).json({error:true,message:"email is required"});

    }
    if(!password){
     return res.status(400).json({error:true,message:"password is required"});

    }
    const isUser=await Usr.findOne({email});
    if(isUser){
        return res.json({error:true,message:"User already exists"});
    }
    const user =new Usr({
        fullname,email,password,
    })
    await user.save();
    const accessToken= jwt.sign({user},process.env.ACCESS_TOKEN_SECRET,{expiresIn:"3600m"});
    return res.json({
        error:false,
        user,accessToken,
        message:"Registered"
    });
})

//login
app.post("/login",async(req,res)=>{
    const {email,password}=req.body;
    if (!email) {
    return res.status(400).json({
        error: true,
        message: "Email is required"
    });
}

if (!password) {
    return res.status(400).json({
        error: true,
        message: "Password is required"
    });
}
  const userInfo=await Usr.findOne({email});
  if(!userInfo){
    return res.status(400).json({message:"User not found"});
  }
  if(userInfo.email == email && userInfo.password==password){
    const user={user:userInfo};
    const accessToken=jwt.sign(user,process.env.ACCESS_TOKEN_SECRET,{expiresIn:"3600m"})
  
  return res.json({
    error:false,
    message:"Logged In",
    email,accessToken,
  })
}else{
    return res.status(400).json({
        message:"Invalid credentials"
    })
}
})

//Get User
app.get("/get-user",authenticateToken,async(req,res)=>{
    const {user}=req.user;
    const isUser=await Usr.findOne({_id:user._id});
    if(!isUser){
        return res.sendStatus(401);
    }
    return res.json({
        user:{
            fullname:isUser.fullname,
        email:isUser.email,
    _id:isUser._id,
createdOn:isUser.createdOn
},
        message:""
    })
})
//add note
app.post("/add-note",authenticateToken,async(req,res)=>{
  const {title,content,tags}=req.body;
  const {user}=req.user;
  if(!title){
    return res.status(400).json({message:"Title is required"});
  }
  if(!content){
    return res.status(400).json({message:"Content is required"});
  }
  try {
     const note=new Note({
        title,content,
        tags:tags || [],
        userId:user._id,
     });
     await note.save();

     return res.json({
        note,
        message:"Note Added"
     });
  } catch (error) {
    return res.status(400).json({message:error.message});
  }
})

//edit note
app.put("/edit-note/:noteId",authenticateToken,async(req,res)=>{
 const noteId=req.params.noteId;
 const {title,content,tags,isPinned}=req.body;
 const {user}=req.user;
 if(!title && !content && !tags){
    return res.status(400).json({message:"No changes provided"});
 }

 try {
    const note= await Note.findOne({_id:noteId,userId:user._id});
    if(!note){
        return res.status(400).json({message:"Note not found"});
    }
    if(title) note.title=title;
    if(content) note.content=content;
    if(tags) note.tags=tags;
    if(isPinned) note.isPinned=isPinned;
    await note.save();
    return res.json({
        note,
        message:"Note Updated Successfully"
    })
 } catch (error) {
    return res.status(500).json({
        error:true,
        message:error.message,
    })
 }
})

//get all notes
app.get("/get-all-notes",authenticateToken,async(req,res)=>{
    const {user}=req.user;
    try {
        const notes=await Note.find({userId:user._id}).sort({isPinned:-1});
        return res.json({
            error:false,
            notes,
            message:"All Notes Retrieved",
        });
    } catch (error) {
        return res.status(500).json({
            error:true,
            message:error.message,
        })
    }
})

//delete note
app.delete("/delete-note/:noteId",authenticateToken,async(req,res)=>{
    const noteId=req.params.noteId;
    const {user}=req.user;
    try {
      const note=await Note.findOne({_id:noteId,userId:user._id});
      if(!note) return res.status(404).json({error:true,message:"Note not found"});      
      await Note.deleteOne({_id:noteId,userId:user._id});
      return res.json({
        error:false,
        message:"Note Deleted"
      })  
    } catch (error) {
        return res.json({message:error.message});
    }
})

//update isPinned
app.put("/update-note-pinned/:noteId",authenticateToken,async(req,res)=>{
    const noteId=req.params.noteId;
 const {isPinned}=req.body;
 const {user}=req.user;
 
 try {
    const note= await Note.findOne({_id:noteId,userId:user._id});
    if(!note){
        return res.status(400).json({message:"Note not found"});
    }
    
    note.isPinned=isPinned;
    await note.save();
    return res.json({
        note,
        message:"Note Updated Successfully"
    })
 } catch (error) {
    return res.status(500).json({
        error:true,
        message:error.message,
    })
 }
})

//Search Bar
app.get("/search-notes",authenticateToken,async(req,res)=>{
    const {user}=req.user;
    const {query}=req.query;
    if(!query){
        return res.status(400).json({error:true,message:"Search Query is required"});
    }
    try {
        const matchingNotes=await Note.find({
            userId:user._id,
            $or:[
                {title:{$regex:new RegExp(query,"i")}},
                {content:{$regex:new RegExp(query,"i")}},
                ],
        });
        return res.json({
            error:false,
            notes:matchingNotes,
            message:"Notes matching the search query retrieved succesfully"
        })
    } catch (error) {
        return res.status(500).json({
            error:true,
            message:"Internal server error",
        })
    }
})
app.listen(8000);
