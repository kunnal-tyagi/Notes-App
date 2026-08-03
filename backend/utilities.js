const jwt=require('jsonwebtoken')

function authenticateToken(req,res,next){
    // console.log(req.header("authorization"));
    
    const authHeader=req.header("authorization");
    // const authHeader=req.header["authorization"];

    const token=authHeader && authHeader.split(" ")[1];
    if(!token) return res.sendStatus(401);
    jwt.verify(token,process.env.ACCESS_TOKEN_SECRET,(err,user)=>{
        //  console.log("VERIFY ERROR:", err);
        // console.log("USER:", user);
        if(err) return res.sendStatus(401);
        req.user=user;
        next();
    });
}
module.exports={authenticateToken,};