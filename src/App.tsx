import { useState } from 'react';
import { AnimalDashGame } from './games/animal-dash/AnimalDashGame';
import { BlockStackGame } from './games/block-stack/BlockStackGame';
import { BubbleBricksGame } from './games/bubble-bricks/BubbleBricksGame';
import { CloudJumperGame } from './games/cloud-jumper/CloudJumperGame';
import { FrogCrossingGame } from './games/frog-crossing/FrogCrossingGame';
import { FruitCatchGame } from './games/fruit-catch/FruitCatchGame';
import { FruitSliceGame } from './games/fruit-slice/FruitSliceGame';
import { JellyMatchGame } from './games/jelly-match/JellyMatchGame';
import { JetpackSquadGame } from './games/jetpack-squad/JetpackSquadGame';
import { MemoryZooGame } from './games/memory-zoo/MemoryZooGame';
import { MergeCrittersGame } from './games/merge-critters/MergeCrittersGame';
import { MotoHillsGame } from './games/moto-hills/MotoHillsGame';
import { NoodleSnakeGame } from './games/noodle-snake/NoodleSnakeGame';
import { StarDefenderGame } from './games/star-defender/StarDefenderGame';
import { WingHopGame } from './games/wing-hop/WingHopGame';
import { HomePage } from './home/HomePage';
import { sound } from './shared/sound';
import type { GameId } from './shared/types';

export default function App() {
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [dailyMode, setDailyMode] = useState(false);

  const handlePlayGame = (gameId: GameId, daily = false) => {
    sound.unlockAudio();
    setDailyMode(daily);
    setActiveGame(gameId);
  };

  const handleHome = () => {
    sound.stopMusic();
    setActiveGame(null);
  };

  if (activeGame === 'animal-dash') {
    return <AnimalDashGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'wing-hop') {
    return <WingHopGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'moto-hills') {
    return <MotoHillsGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'jetpack-squad') {
    return <JetpackSquadGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'cloud-jumper') {
    return <CloudJumperGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'noodle-snake') {
    return <NoodleSnakeGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'bubble-bricks') {
    return <BubbleBricksGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'fruit-catch') {
    return <FruitCatchGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'fruit-slice') {
    return <FruitSliceGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'merge-critters') {
    return <MergeCrittersGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'memory-zoo') {
    return <MemoryZooGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'block-stack') {
    return <BlockStackGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'jelly-match') {
    return <JellyMatchGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'frog-crossing') {
    return <FrogCrossingGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }
  if (activeGame === 'star-defender') {
    return <StarDefenderGame initialDailyMode={dailyMode} onHome={handleHome} />;
  }

  return <HomePage onPlayGame={handlePlayGame} />;
}
