import mongoose from 'mongoose'

export const dateDB = async() =>{
    try {
        const uri = await mongoose.connect('mongodb+srv://arregazab1718:*R920911*@arregazab.o5ny7lk.mongodb.net/?retryWrites=true&w=majority&appName=ArrEGaZaB', {dbName: 'dateDB'})
        console.log('Date Database connected sucessfully');
    } catch (error) {
        console.log(error);
        console.log('DB connection failed')
    }
}
