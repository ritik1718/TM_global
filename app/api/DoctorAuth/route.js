import {NextResponse} from 'next/server'
import { Doctor_Auth } from '@/models/Doctor';
import { connectdb } from '@/database/db'



connectdb()

export  async function GET(){
    try{ 
   const doctorInfo = await Doctor_Auth.find();
   return NextResponse.json(doctorInfo) ;
       }
   catch(error){
    console.log(error)
    return NextResponse.json(
        {message: "failed to download doctorINFO"},
        {status:404} 
    )
   }    
}