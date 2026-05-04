const path = require('path')
const http = require('http')
const express = require('express')
const socketio = require('socket.io')
const Filter = require('bad-words')
const { generateMessage, generateLocationMessage } = require('./utils/messages')
const {adduser, removeUser, getUser, getUsersInRoom, addUser} = require('./utils/users')

const app = express()

// Express create server by default
const server = http.createServer(app)

// Socket.io expect to be called with server
const io = socketio(server)

const port = process.env.PORT || 3000

const publicDirectoryPath = path.join(__dirname, '../public')

app.use(express.static(publicDirectoryPath))

// let count = 0

// Socket is an object and contains information about the connection
// The below function going to run one time for each new connection
io.on('connection', (socket) => {
    console.log('New websocket connection')

    // // Send mesage to the connecting client
    // socket.emit('countUpdated', count)

    // // Listen to the event from the client
    // socket.on('increment', () => {
    //     count++;

    //     // Emit the event for every connection
    //     io.emit('countUpdated', count)
    // })


    // socket.emit('message', generateMessage('Welcome!'))
    // socket.broadcast.emit('message', generateMessage('A new user has joined!'))

    // Send to everyone except the connecting client
    socket.broadcast.emit('message', 'New user has joined')

    socket.on('join', ({ username, room }, callback = () => {}) => {
        const {user, error} = addUser({ id: socket.id, username, room })
        
        if(error){
            return callback(error)
        }

        socket.join(user.room)

        // Emitting the event to the room
        socket.emit('message', generateMessage('Admin','Welcome!'))
        socket.broadcast.to(user.room).emit('message', generateMessage('Admin', `${user.username} has joined!`))

        io.to(user.room).emit('roomData', {
            room: user.room,
            users: getUsersInRoom(user.room)
        })

        callback()

    })

    socket.on('sendMessage', (message, callback) => {
            const filter = new Filter()
    if(filter.isProfane(message)){
        return callback('Profanity is not allowed')
    }

    const user = getUser(socket.id)
        // io.emit('message', generateMessage(message))
        io.to(user.room).emit('message', generateMessage(user.username, message))
        callback()
    })

    socket.on('sendLocation', (coords, callback) => {
        const user = getUser(socket.id)
        
        // io.emit('locationMessage', `https://google.com/maps?q=${coords.latitude},${coords.longitude}`)
        io.to(user.room).emit('locationMessage', generateLocationMessage(user.username, 'https://google.com/maps?q=${coords.latitude},${coords.longitude}'))
        callback('Location shared!')
    })

    // When a connection disconnect
    socket.on('disconnect', () => {
        const user = removeUser(socket.id)

        if(user){
         io.to(user.room).emit('message', generateMessage('Admin', `${user.username} has left!`))
         io.to(user.room).emit('roomData', {
            room: user.room,
            users: getUsersInRoom(user.room)
         })
        }
    })

})

// User server listen, instead of app.listen
server.listen(port, () => {
    console.log(`Server is up on port ${port}`)
})