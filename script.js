document.addEventListener('DOMContentLoaded', () => {
    const video = document.getElementById('videoElement');
    const canvas = document.getElementById('hiddenCanvas');
    const ctx = canvas.getContext('2d');
    const snapBtn = document.getElementById('snapBtn');
    const countdownEl = document.getElementById('countdown');
    const flashEl = document.getElementById('flash');
    const finalStripImg = document.getElementById('finalStrip');
    const printAnimContainer = document.getElementById('printAnimation');
    const downloadBtn = document.getElementById('downloadBtn');
    const closeStripBtn = document.getElementById('closeStripBtn');
    const galleryGrid = document.getElementById('galleryGrid');
    const clearGalleryBtn = document.getElementById('clearGallery');
    const frameBtns = document.querySelectorAll('.filter-btn');
    const photoCountInput = document.getElementById('photoCountInput');

    let currentFrame = 'noir';
    let photos = [];
    let photoCount = 4;
    const COUNTDOWN_SECONDS = 3;
    const STRIP_WIDTH = 300;
    const PHOTO_HEIGHT = 300;
    const PADDING = 25;
    const BOTTOM_LABEL_HEIGHT = 100;

    navigator.mediaDevices.getUserMedia({ video: true })
        .then(stream => {
            video.srcObject = stream;
        })
        .catch(err => {
            console.error(err);
        });

    frameBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            frameBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFrame = btn.dataset.frame;
        });
    });

    photoCountInput.addEventListener('change', (e) => {
        let val = parseInt(e.target.value);
        if (val < 1) val = 1;
        if (val > 8) val = 8;
        photoCount = val;
        e.target.value = val;
    });

    snapBtn.addEventListener('click', startPhotoboothSequence);

    function startPhotoboothSequence() {
        if (snapBtn.disabled) return;
        snapBtn.disabled = true;
        snapBtn.textContent = 'Poser...';
        photos = [];
        printAnimContainer.classList.add('hidden');
        printAnimContainer.classList.remove('developed');

        takePhotoLoop(0);
    }

    function takePhotoLoop(index) {
        if (index >= photoCount) {
            generateStrip();
            return;
        }

        let count = COUNTDOWN_SECONDS;
        countdownEl.classList.remove('hidden');
        countdownEl.textContent = count;

        countdownEl.classList.remove('animate-count');
        void countdownEl.offsetWidth;
        countdownEl.classList.add('animate-count');

        const timer = setInterval(() => {
            count--;
            if (count > 0) {
                countdownEl.textContent = count;
                countdownEl.classList.remove('animate-count');
                void countdownEl.offsetWidth;
                countdownEl.classList.add('animate-count');
            } else {
                clearInterval(timer);
                countdownEl.classList.add('hidden');
                triggerFlash();
                captureFrame();
                setTimeout(() => takePhotoLoop(index + 1), 1200);
            }
        }, 1000);
    }

    function triggerFlash() {
        flashEl.classList.remove('hidden');
        flashEl.classList.add('animate-flash');
        setTimeout(() => {
            flashEl.classList.remove('animate-flash');
            flashEl.classList.add('hidden');
        }, 200);
    }

    function captureFrame() {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height);
        ctx.restore();

        let frameData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let data = frameData.data;

        if (currentFrame === 'noir') {
            for (let i = 0; i < data.length; i += 4) {
                let avg = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
                let contrast = 1.2;
                avg = ((avg - 128) * contrast) + 128;
                data[i] = avg;
                data[i + 1] = avg;
                data[i + 2] = avg;
            }
        } else if (currentFrame === 'cheetah') {
            for (let i = 0; i < data.length; i += 4) {
                let r = data[i];
                let g = data[i + 1];
                let b = data[i + 2];
                data[i] = (r * 0.393) + (g * 0.769) + (b * 0.189);
                data[i + 1] = (r * 0.349) + (g * 0.686) + (b * 0.168);
                data[i + 2] = (r * 0.272) + (g * 0.534) + (b * 0.131);
            }
        } else if (currentFrame === 'disco') {
            for (let i = 0; i < data.length; i += 4) {
                data[i] = data[i] * 1.1;
                data[i + 2] = data[i + 2] * 1.2;
            }
        }

        ctx.putImageData(frameData, 0, 0);
        photos.push(canvas.toDataURL('image/png'));
    }

    function generateStrip() {
        const imgPromises = photos.map(src => {
            return new Promise(resolve => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.src = src;
            });
        });

        Promise.all(imgPromises).then(images => {
            const destWidth = STRIP_WIDTH - (PADDING * 2);
            const photoHeights = images.map(img => Math.round(destWidth * img.height / img.width));
            const currentStripHeight = PADDING + photoHeights.reduce((sum, height) => sum + height + PADDING, 0) + BOTTOM_LABEL_HEIGHT;

            canvas.width = STRIP_WIDTH;
            canvas.height = currentStripHeight;

            ctx.fillStyle = '#111';
            ctx.fillRect(0, 0, STRIP_WIDTH, currentStripHeight);

            if (currentFrame === 'cheetah') {
                ctx.fillStyle = '#0f0a00';
                ctx.fillRect(0, 0, STRIP_WIDTH, currentStripHeight);
            }

            let yPos = PADDING;
            images.forEach((img, index) => {
                const destHeight = photoHeights[index];
                ctx.drawImage(img, 0, 0, img.width, img.height, PADDING, yPos, destWidth, destHeight);

                ctx.strokeStyle = '#d4af37';
                ctx.lineWidth = 1;
                ctx.strokeRect(PADDING, yPos, destWidth, destHeight);

                yPos += destHeight + PADDING;
            });

            drawFooter(ctx, currentStripHeight);

            const finalData = canvas.toDataURL('image/png');
            finalStripImg.src = finalData;

            printAnimContainer.classList.remove('hidden');
            setTimeout(() => {
                printAnimContainer.classList.add('developed');
            }, 50);

            saveToGallery(finalData);
            snapBtn.disabled = false;
            snapBtn.textContent = 'Strike a Pose';
        });
    }

    function drawFooter(ctx, stripHeight) {
        ctx.textAlign = 'center';
        let footerCenter = stripHeight - (BOTTOM_LABEL_HEIGHT / 2);

        if (currentFrame === 'cheetah') {
            ctx.fillStyle = '#d4af37';
            ctx.font = '30px "Great Vibes"';
            ctx.fillText('Yakap by Rei', STRIP_WIDTH / 2, footerCenter + 5);
        } else if (currentFrame === 'disco') {
            ctx.fillStyle = '#ff007f';
            ctx.font = '24px "Montserrat"';
            ctx.font = 'bold 24px "Montserrat"';
            ctx.fillText('Marahuyo by Rei', STRIP_WIDTH / 2, footerCenter + 8);
        } else {
            ctx.fillStyle = '#fff';
            ctx.font = '32px "Great Vibes"';
            ctx.fillText('Mahal by Rei', STRIP_WIDTH / 2, footerCenter + 5);
        }

        ctx.font = '10px "Montserrat"';
        ctx.fillStyle = '#666';
        ctx.fillText(new Date().toLocaleDateString(), STRIP_WIDTH / 2, stripHeight - 10);
    }

    function loadGallery() {
        const saved = JSON.parse(localStorage.getItem('divaGallery') || '[]');
        galleryGrid.innerHTML = '';
        saved.forEach(src => {
            const img = document.createElement('img');
            img.src = src;
            img.classList.add('gallery-item');
            img.onclick = () => {
                finalStripImg.src = src;
                printAnimContainer.classList.remove('hidden');
                setTimeout(() => printAnimContainer.classList.add('developed'), 10);
            };
            galleryGrid.appendChild(img);
        });
    }

    function saveToGallery(dataUrl) {
        const saved = JSON.parse(localStorage.getItem('divaGallery') || '[]');
        saved.unshift(dataUrl);
        if (saved.length > 12) saved.pop();
        localStorage.setItem('divaGallery', JSON.stringify(saved));
        loadGallery();
    }

    downloadBtn.addEventListener('click', () => {
        const date = new Date();
        const month = date.getMonth() + 1;
        const day = date.getDate();

        const a = document.createElement('a');
        a.href = finalStripImg.src;
        a.download = `bestmemory${month}${day}.png`;
        a.click();
    });

    closeStripBtn.addEventListener('click', () => {
        printAnimContainer.classList.remove('developed');
        setTimeout(() => printAnimContainer.classList.add('hidden'), 800);
    });

    clearGalleryBtn.addEventListener('click', () => {
        if (confirm('Clear your history?')) {
            localStorage.removeItem('divaGallery');
            loadGallery();
        }
    });

    loadGallery();
});