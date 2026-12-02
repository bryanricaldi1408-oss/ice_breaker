import {Header} from "./Header"
import { Route, Router } from "@solidjs/router"
import Home from "./Home"
import RoomCode from "./RoomCode";
import CreateGame from "./CreateGame";
import "./css/style.css"
import DisplayCode from "./DisplayCode";
import WaitingRoom from "./WaitingRoom";
import Preview from "./Preview";

import MainLayout from "./MainLayout";
import Admin from "./Admin";
import PlayerGame from "./PlayerGame";
import HostGame from "./HostGame";
const App = () => {
    return (
        <>
            <Router>
                <Route component={MainLayout}>
                    <Route path="/" component={Home} /> 
                    <Route path="/create-game" component={CreateGame} />
                    <Route path="/display-code" component={DisplayCode} />
                </Route>

                <Route path="/waiting-room" component={WaitingRoom} />
                <Route path="/admin" component={Admin} />
                <Route path="/room-code" component={RoomCode}/>
                <Route path="/preview" component={Preview}/>
                <Route path="/player-game" component={PlayerGame}/>
                <Route path="/host-game-host" component={HostGame}/>
            </Router> 
        </>
    )    
}

export default App