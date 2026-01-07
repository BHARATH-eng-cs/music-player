// Music Player Application
class MusicPlayer {
    constructor() {
        this.audio = document.getElementById('audio-player');
        this.playlist = [];
        this.currentIndex = 0;
        this.isPlaying = false;
        this.isShuffled = false;
        this.repeatMode = 'none'; // 'none', 'one', 'all'
        this.originalPlaylist = [];

        // Sync state
        this.clientId = Math.random().toString(36).slice(2, 10);
        this.roomId = null;
        this.ws = null;
        this.isSyncMaster = false;
        
        this.initializeElements();
        this.detectDevice();
        this.loadPlaylist();
        this.setupEventListeners();
        this.setupSyncControls();
        this.updateUI();
    }

    initializeElements() {
        // Control buttons
        this.playPauseBtn = document.getElementById('play-pause-btn');
        this.prevBtn = document.getElementById('prev-btn');
        this.nextBtn = document.getElementById('next-btn');
        this.shuffleBtn = document.getElementById('shuffle-btn');
        this.repeatBtn = document.getElementById('repeat-btn');
        
        // Progress elements
        this.progressSlider = document.getElementById('progress-slider');
        this.progress = document.getElementById('progress');
        this.currentTimeEl = document.getElementById('current-time');
        this.totalTimeEl = document.getElementById('total-time');
        
        // Volume elements
        this.volumeSlider = document.getElementById('volume-slider');
        this.volumeValue = document.getElementById('volume-value');
        this.volumeIcon = document.getElementById('volume-icon');
        
        // Song info elements
        this.songTitle = document.getElementById('song-title');
        this.songArtist = document.getElementById('song-artist');
        this.albumArt = document.getElementById('album-art');
        
        // Playlist elements
        this.playlistContainer = document.getElementById('playlist');
        this.searchInput = document.getElementById('search-input');
        this.deviceType = document.getElementById('device-type');

        // Sync elements
        this.createRoomBtn = document.getElementById('create-room-btn');
        this.joinRoomBtn = document.getElementById('join-room-btn');
        this.roomInput = document.getElementById('room-input');
        this.roomInfo = document.getElementById('room-info');
        this.syncStatusDot = document.getElementById('sync-status-dot');
        this.syncStatusText = document.getElementById('sync-status-text');
    }

    detectDevice() {
        const userAgent = navigator.userAgent || navigator.vendor || window.opera;
        let device = 'Desktop';
        
        if (/android/i.test(userAgent)) {
            device = 'Android';
        } else if (/iPad|iPhone|iPod/.test(userAgent) && !window.MSStream) {
            device = 'iOS';
        } else if (/tablet/i.test(userAgent)) {
            device = 'Tablet';
        } else if (/mobile/i.test(userAgent)) {
            device = 'Mobile';
        }
        
        this.deviceType.textContent = device;
    }

    loadPlaylist() {
        // Sample playlist with free music URLs (you can replace these with your own)
        this.playlist = [
            {
                title: "Epic Cinematic",
                artist: "Free Music",
                src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
                duration: "3:45",
                cover: "https://via.placeholder.com/300x300/667eea/ffffff?text=Epic"
            },
            {
                title: "Ambient Dreams",
                artist: "Free Music",
                src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
                duration: "4:12",
                cover: "https://via.placeholder.com/300x300/764ba2/ffffff?text=Ambient"
            },
            {
                title: "Electronic Vibes",
                artist: "Free Music",
                src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
                duration: "3:28",
                cover: "https://via.placeholder.com/300x300/f093fb/ffffff?text=Electronic"
            },
            {
                title: "Jazz Lounge",
                artist: "Free Music",
                src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
                duration: "5:15",
                cover: "https://via.placeholder.com/300x300/667eea/ffffff?text=Jazz"
            },
            {
                title: "Rock Anthem",
                artist: "Free Music",
                src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3",
                duration: "4:30",
                cover: "https://via.placeholder.com/300x300/764ba2/ffffff?text=Rock"
            }
        ];
        
        this.originalPlaylist = [...this.playlist];
        this.renderPlaylist();
    }

    renderPlaylist() {
        this.playlistContainer.innerHTML = '';
        
        this.playlist.forEach((song, index) => {
            const item = document.createElement('div');
            item.className = 'playlist-item';
            if (index === this.currentIndex) {
                item.classList.add('active');
            }
            
            item.innerHTML = `
                <span class="playlist-item-number">${index + 1}</span>
                <div class="playlist-item-info">
                    <div class="playlist-item-title">${song.title}</div>
                    <div class="playlist-item-artist">${song.artist}</div>
                </div>
                <span class="playlist-item-duration">${song.duration}</span>
            `;
            
            item.addEventListener('click', () => this.playSong(index));
            this.playlistContainer.appendChild(item);
        });
    }

    setupEventListeners() {
        // Play/Pause button
        this.playPauseBtn.addEventListener('click', () => {
            this.togglePlayPause();
            this.broadcastState({ type: 'playPause' });
        });
        
        // Previous/Next buttons
        this.prevBtn.addEventListener('click', () => {
            this.playPrevious();
            this.broadcastState({ type: 'previous' });
        });
        this.nextBtn.addEventListener('click', () => {
            this.playNext();
            this.broadcastState({ type: 'next' });
        });
        
        // Shuffle button
        this.shuffleBtn.addEventListener('click', () => {
            this.toggleShuffle();
            this.broadcastState({ type: 'shuffle', isShuffled: this.isShuffled });
        });
        
        // Repeat button
        this.repeatBtn.addEventListener('click', () => {
            this.toggleRepeat();
            this.broadcastState({ type: 'repeat', repeatMode: this.repeatMode });
        });
        
        // Progress slider
        this.progressSlider.addEventListener('input', (e) => {
            const percent = e.target.value;
            const time = (percent / 100) * this.audio.duration;
            this.audio.currentTime = time;
            this.broadcastState({ type: 'seek', currentTime: this.audio.currentTime });
        });
        
        // Volume slider
        this.volumeSlider.addEventListener('input', (e) => {
            const volume = e.target.value;
            this.audio.volume = volume / 100;
            this.volumeValue.textContent = `${volume}%`;
            this.updateVolumeIcon(volume);
            this.broadcastState({ type: 'volume', volume });
        });
        
        // Audio events
        this.audio.addEventListener('loadedmetadata', () => {
            this.totalTimeEl.textContent = this.formatTime(this.audio.duration);
            this.progressSlider.max = 100;
        });
        
        this.audio.addEventListener('timeupdate', () => {
            this.updateProgress();
        });
        
        this.audio.addEventListener('ended', () => {
            this.handleSongEnd();
        });
        
        this.audio.addEventListener('play', () => {
            this.isPlaying = true;
            this.updatePlayPauseButton();
            this.broadcastState({ type: 'status', isPlaying: true });
        });
        
        this.audio.addEventListener('pause', () => {
            this.isPlaying = false;
            this.updatePlayPauseButton();
            this.broadcastState({ type: 'status', isPlaying: false });
        });
        
        // Search functionality
        this.searchInput.addEventListener('input', (e) => {
            this.filterPlaylist(e.target.value);
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && e.target.tagName !== 'INPUT') {
                e.preventDefault();
                this.togglePlayPause();
                this.broadcastState({ type: 'playPause' });
            } else if (e.code === 'ArrowLeft') {
                this.playPrevious();
                this.broadcastState({ type: 'previous' });
            } else if (e.code === 'ArrowRight') {
                this.playNext();
                this.broadcastState({ type: 'next' });
            }
        });
    }

    setupSyncControls() {
        if (!this.createRoomBtn || !this.joinRoomBtn) return;

        this.createRoomBtn.addEventListener('click', () => {
            const roomId = Math.random().toString(36).slice(2, 8).toUpperCase();
            this.connectToRoom(roomId);
        });

        this.joinRoomBtn.addEventListener('click', () => {
            const roomId = (this.roomInput.value || '').trim().toUpperCase();
            if (!roomId) {
                alert('Please enter a room code.');
                return;
            }
            this.connectToRoom(roomId);
        });
    }

    connectToRoom(roomId) {
        const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
        const host = location.hostname;
        const wsUrl = `${protocol}://${host}:5501`;

        if (this.ws) {
            this.ws.close();
        }

        this.ws = new WebSocket(wsUrl);
        this.roomId = roomId;
        this.isSyncMaster = false;

        this.updateSyncStatus('Connecting...', false);

        this.ws.onopen = () => {
            this.updateSyncStatus('Connected', true);
            this.roomInfo.textContent = `Room: ${roomId}`;

            this.ws.send(JSON.stringify({
                type: 'join',
                roomId,
                clientId: this.clientId
            }));

            // Send current state to others
            this.broadcastState({ type: 'fullState', state: this.getCurrentState() });
        };

        this.ws.onmessage = (event) => {
            let data;
            try {
                data = JSON.parse(event.data);
            } catch {
                return;
            }

            // Ignore messages without a type
            if (!data.type) return;

            // Ignore messages we originated (by convention, we just don't loop)
            if (data.clientId && data.clientId === this.clientId) return;

            this.handleRemoteAction(data);
        };

        this.ws.onclose = () => {
            this.updateSyncStatus('Disconnected', false);
            this.roomInfo.textContent = 'No room';
        };

        this.ws.onerror = () => {
            this.updateSyncStatus('Error', false);
        };
    }

    updateSyncStatus(text, online) {
        if (!this.syncStatusDot || !this.syncStatusText) return;
        this.syncStatusText.textContent = text;
        this.syncStatusDot.classList.toggle('online', online);
        this.syncStatusDot.classList.toggle('offline', !online);
    }

    broadcastState(payload) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.roomId) return;
        const message = {
            ...payload,
            roomId: this.roomId,
            clientId: this.clientId
        };
        this.ws.send(JSON.stringify(message));
    }

    getCurrentState() {
        return {
            index: this.currentIndex,
            isPlaying: this.isPlaying,
            currentTime: this.audio.currentTime || 0,
            volume: this.volumeSlider.value,
            isShuffled: this.isShuffled,
            repeatMode: this.repeatMode
        };
    }

    handleRemoteAction(data) {
        const { type } = data;

        if (type === 'fullState' && data.state) {
            const state = data.state;
            if (typeof state.index === 'number') {
                this.playSong(state.index);
                this.audio.currentTime = state.currentTime || 0;
                if (state.isPlaying) {
                    this.audio.play().catch(() => {});
                } else {
                    this.audio.pause();
                }
                if (state.volume !== undefined) {
                    this.volumeSlider.value = state.volume;
                    this.audio.volume = state.volume / 100;
                    this.updateVolumeIcon(state.volume);
                }
                this.isShuffled = !!state.isShuffled;
                this.repeatMode = state.repeatMode || 'none';
            }
            return;
        }

        if (type === 'playPause') {
            this.togglePlayPause();
        } else if (type === 'previous') {
            this.playPrevious();
        } else if (type === 'next') {
            this.playNext();
        } else if (type === 'shuffle') {
            if (typeof data.isShuffled === 'boolean' && data.isShuffled !== this.isShuffled) {
                this.toggleShuffle();
            }
        } else if (type === 'repeat') {
            if (data.repeatMode && data.repeatMode !== this.repeatMode) {
                this.repeatMode = data.repeatMode;
                this.toggleRepeat(); // toggleRepeat cycles, but we want a direct set
            }
        } else if (type === 'seek' && typeof data.currentTime === 'number') {
            this.audio.currentTime = data.currentTime;
        } else if (type === 'volume' && typeof data.volume === 'number') {
            this.volumeSlider.value = data.volume;
            this.audio.volume = data.volume / 100;
            this.updateVolumeIcon(data.volume);
        } else if (type === 'status' && typeof data.isPlaying === 'boolean') {
            if (data.isPlaying && !this.isPlaying) {
                this.audio.play().catch(() => {});
            } else if (!data.isPlaying && this.isPlaying) {
                this.audio.pause();
            }
        }
    }

    playSong(index) {
        if (index < 0 || index >= this.playlist.length) return;
        
        this.currentIndex = index;
        const song = this.playlist[index];
        
        this.audio.src = song.src;
        this.songTitle.textContent = song.title;
        this.songArtist.textContent = song.artist;
        this.albumArt.src = song.cover;
        
        this.audio.load();
        this.audio.play().catch(err => {
            console.error('Error playing song:', err);
            alert('Unable to play this song. Please try another one.');
        });
        
        this.renderPlaylist();
    }

    togglePlayPause() {
        if (this.audio.src) {
            if (this.isPlaying) {
                this.audio.pause();
            } else {
                this.audio.play();
            }
        } else if (this.playlist.length > 0) {
            this.playSong(0);
        }
    }

    playPrevious() {
        if (this.repeatMode === 'one') {
            this.audio.currentTime = 0;
            this.audio.play();
            return;
        }
        
        if (this.currentIndex > 0) {
            this.playSong(this.currentIndex - 1);
        } else if (this.repeatMode === 'all') {
            this.playSong(this.playlist.length - 1);
        }
    }

    playNext() {
        if (this.repeatMode === 'one') {
            this.audio.currentTime = 0;
            this.audio.play();
            return;
        }
        
        if (this.currentIndex < this.playlist.length - 1) {
            this.playSong(this.currentIndex + 1);
        } else if (this.repeatMode === 'all') {
            this.playSong(0);
        }
    }

    handleSongEnd() {
        if (this.repeatMode === 'one') {
            this.audio.currentTime = 0;
            this.audio.play();
        } else if (this.repeatMode === 'all') {
            this.playNext();
        } else if (this.currentIndex < this.playlist.length - 1) {
            this.playNext();
        }
    }

    toggleShuffle() {
        this.isShuffled = !this.isShuffled;
        this.shuffleBtn.classList.toggle('active', this.isShuffled);
        
        if (this.isShuffled) {
            // Shuffle playlist
            const currentSong = this.playlist[this.currentIndex];
            const shuffled = [...this.playlist];
            shuffled.splice(this.currentIndex, 1);
            
            // Fisher-Yates shuffle
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
            
            shuffled.unshift(currentSong);
            this.playlist = shuffled;
            this.currentIndex = 0;
        } else {
            // Restore original order
            const currentSong = this.playlist[this.currentIndex];
            this.playlist = [...this.originalPlaylist];
            this.currentIndex = this.playlist.findIndex(song => song.src === currentSong.src);
        }
        
        this.renderPlaylist();
    }

    toggleRepeat() {
        const modes = ['none', 'all', 'one'];
        const currentModeIndex = modes.indexOf(this.repeatMode);
        this.repeatMode = modes[(currentModeIndex + 1) % modes.length];
        
        this.repeatBtn.classList.toggle('active', this.repeatMode !== 'none');
        
        // Update icon based on repeat mode
        const icon = this.repeatBtn.querySelector('i');
        if (this.repeatMode === 'one') {
            icon.className = 'fas fa-redo';
            icon.style.opacity = '1';
        } else if (this.repeatMode === 'all') {
            icon.className = 'fas fa-redo';
            icon.style.opacity = '0.7';
        } else {
            icon.className = 'fas fa-redo';
            icon.style.opacity = '0.5';
        }
    }

    updateProgress() {
        if (this.audio.duration) {
            const percent = (this.audio.currentTime / this.audio.duration) * 100;
            this.progress.style.width = `${percent}%`;
            this.progressSlider.value = percent;
            this.currentTimeEl.textContent = this.formatTime(this.audio.currentTime);
        }
    }

    updatePlayPauseButton() {
        const icon = this.playPauseBtn.querySelector('#play-icon');
        if (this.isPlaying) {
            icon.className = 'fas fa-pause';
        } else {
            icon.className = 'fas fa-play';
        }
    }

    updateVolumeIcon(volume) {
        if (volume == 0) {
            this.volumeIcon.className = 'fas fa-volume-mute';
        } else if (volume < 50) {
            this.volumeIcon.className = 'fas fa-volume-down';
        } else {
            this.volumeIcon.className = 'fas fa-volume-up';
        }
    }

    filterPlaylist(searchTerm) {
        const term = searchTerm.toLowerCase();
        const items = this.playlistContainer.querySelectorAll('.playlist-item');
        
        items.forEach((item, index) => {
            const song = this.playlist[index];
            const matches = song.title.toLowerCase().includes(term) || 
                          song.artist.toLowerCase().includes(term);
            
            item.style.display = matches ? 'flex' : 'none';
        });
    }

    formatTime(seconds) {
        if (isNaN(seconds)) return '0:00';
        
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    updateUI() {
        // Set initial volume
        this.audio.volume = this.volumeSlider.value / 100;
        this.updateVolumeIcon(this.volumeSlider.value);
    }
}

// Initialize the music player when the page loads
document.addEventListener('DOMContentLoaded', () => {
    window.musicPlayer = new MusicPlayer();
});

// Service Worker for offline support (optional)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('Service Worker registered'))
            .catch(err => console.log('Service Worker registration failed'));
    });
}

