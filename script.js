    const themeToggle = document.getElementById('theme-toggle');
    const themeThumb = document.getElementById('theme-thumb');
    const themeLabel = document.getElementById('theme-label');
    const themeAutoButton = document.getElementById('theme-auto-btn');
    const deviceClock = document.getElementById('device-clock');
    const sun = document.getElementById('sun');
    const moon = document.getElementById('moon');
    const photoBackdropCurrent = document.getElementById('sky-backdrop-current');
    const photoBackdropNext = document.getElementById('sky-backdrop-next');
    const isPhoneOrTablet = /Android|iPhone|iPad|iPod|Mobile|Tablet|Windows Phone/i.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    document.body.dataset.deviceMode = isPhoneOrTablet ? 'live' : 'static';
    const photoKeyframes = Array.from(document.querySelectorAll('.sky-photo')).map(image => {
      const [hour, minute] = image.dataset.time.split(':').map(Number);
      return { image, minuteOfDay: hour * 60 + minute };
    });
    const photoCycleStart = photoKeyframes[0].minuteOfDay;
    const photoFrameOffsets = photoKeyframes.map(({ minuteOfDay }) => (
      (minuteOfDay - photoCycleStart + 1440) % 1440
    ));
    if (photoKeyframes.length < 2 || photoFrameOffsets.some((offset, index) => (
      index > 0 && offset <= photoFrameOffsets[index - 1]
    ))) {
      throw new Error('Station photo keyframes must be ordered within one 24-hour cycle.');
    }
    let themeMode = 'auto';

    function getGreetingForDeviceTime(now) {
      const hour = now.getHours();
      if (hour < 6 || hour >= 22) return 'Шөнийн мэнд';
      if (hour >= 6 && hour < 12) return 'Өглөөний мэнд';
      if (hour >= 12 && hour < 18) return 'Өдрийн мэнд';
      return 'Оройн мэнд';
    }

    function setTheme(theme, now = new Date()) {
      const isDark = theme === 'dark';
      const greeting = getGreetingForDeviceTime(now);
      document.body.dataset.theme = isDark ? 'dark' : 'light';
      themeThumb.textContent = isDark ? '☾' : '☀';
      themeToggle.setAttribute('aria-pressed', String(isDark));
      themeAutoButton.textContent = greeting;
      themeAutoButton.setAttribute('aria-label', 'Автомат горимд шилжих');
      themeAutoButton.title = 'Автомат горимд шилжих';
      themeLabel.hidden = themeMode !== 'auto';
      if (themeMode === 'auto') {
        themeLabel.textContent = greeting;
      } else {
        themeLabel.textContent = `Гар тохиргоо · ${isDark ? 'Харанхуй' : 'Гэрэлтэй'}`;
      }
    }

    function getThemeForDeviceTime(now) {
      const hour = now.getHours();
      return hour >= 18 || hour < 6 ? 'dark' : 'light';
    }

    function updateDeviceTimeAndTheme() {
      const now = new Date();
      const pad = value => String(value).padStart(2, '0');
      const minuteOfDay = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
      deviceClock.textContent = `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())} · ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

      if (themeMode === 'auto') {
        setTheme(getThemeForDeviceTime(now), now);
      }

      updatePhotoSequence(minuteOfDay);
      updateCelestialScene(now, minuteOfDay);
    }

    function updatePhotoSequence(minuteOfDay) {
      const cycleMinute = (minuteOfDay - photoCycleStart + 1440) % 1440;

      for (let index = 0; index < photoKeyframes.length; index += 1) {
        const nextIndex = (index + 1) % photoKeyframes.length;
        const currentOffset = photoFrameOffsets[index];
        const nextOffset = index === photoKeyframes.length - 1
          ? 1440
          : photoFrameOffsets[nextIndex];

        if (cycleMinute < currentOffset || cycleMinute >= nextOffset) {
          continue;
        }

        const progress = (cycleMinute - currentOffset) / (nextOffset - currentOffset);
        const currentImage = photoKeyframes[index].image;
        const nextImage = photoKeyframes[nextIndex].image;
        if (!isPhoneOrTablet) {
          photoKeyframes.forEach(({ image }) => {
            image.style.opacity = '0';
            image.style.zIndex = '1';
          });
          currentImage.style.opacity = '1';
          currentImage.style.zIndex = '2';
          if (photoBackdropCurrent.src !== currentImage.src) {
            photoBackdropCurrent.src = currentImage.src;
          }
          photoBackdropCurrent.style.opacity = '1';
          photoBackdropNext.style.opacity = '0';
          return;
        }

        photoKeyframes.forEach(({ image }) => {
          image.style.opacity = '0';
          image.style.zIndex = '1';
        });
        currentImage.style.opacity = '1';
        nextImage.style.opacity = String(progress);
        nextImage.style.zIndex = '2';
        if (photoBackdropCurrent.src !== currentImage.src) {
          photoBackdropCurrent.src = currentImage.src;
        }
        if (photoBackdropNext.src !== nextImage.src) {
          photoBackdropNext.src = nextImage.src;
        }
        photoBackdropCurrent.style.opacity = '1';
        photoBackdropNext.style.opacity = String(progress);
        return;
      }

      throw new Error(`No station photo keyframe matches minute ${cycleMinute}.`);
    }

    function updateCelestialScene(now, minuteOfDay) {
      const sunrise = 6 * 60;
      const sunset = 18 * 60;
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      const skyPhoto = document.querySelector('.sky-photo');
      const photoAspectRatio = skyPhoto.naturalWidth && skyPhoto.naturalHeight
        ? skyPhoto.naturalWidth / skyPhoto.naturalHeight
        : viewportWidth / viewportHeight;
      const viewportAspectRatio = viewportWidth / viewportHeight;
      const photoHorizon = 0.43;
      const horizonRatio = viewportAspectRatio > photoAspectRatio
        ? Math.max(0.12, 1 - (1 - photoHorizon) * (viewportAspectRatio / photoAspectRatio))
        : photoHorizon;
      const horizon = viewportHeight * horizonRatio;
      const arcHeight = horizon * 0.72;
      const celestialRadius = sun.offsetWidth / 2;
      const celestialTravel = viewportWidth - celestialRadius * 2;

      const sunProgress = (minuteOfDay - sunrise) / (sunset - sunrise);
      const sunIsUp = sunProgress >= 0 && sunProgress <= 1;
      const clampedSunProgress = Math.min(1, Math.max(0, sunProgress));
      const sunX = celestialRadius + clampedSunProgress * celestialTravel;
      const sunY = horizon - Math.sin(Math.PI * clampedSunProgress) * arcHeight;
      sun.style.left = `${sunX}px`;
      sun.style.top = `${sunY}px`;
      sun.style.opacity = sunIsUp ? '1' : '0';

      const julianDate = now.getTime() / 86400000 + 2440587.5;
      const lunarCycle = 29.530588853;
      const newMoonEpoch = 2451550.1;
      const moonPhase = ((julianDate - newMoonEpoch) / lunarCycle % 1 + 1) % 1;
      const moonIllumination = (1 - Math.cos(2 * Math.PI * moonPhase)) / 2;
      const moonrise = (sunrise + moonPhase * 1440) % 1440;
      const moonHoursSinceRise = (minuteOfDay - moonrise + 1440) % 1440;
      const moonIsUp = moonHoursSinceRise < 720;
      const moonProgress = moonHoursSinceRise / 720;

      moon.style.left = `${celestialRadius + moonProgress * celestialTravel}px`;
      moon.style.top = `${horizon - Math.sin(Math.PI * moonProgress) * arcHeight}px`;
      moon.style.opacity = moonIsUp ? String(0.16 + moonIllumination * 0.84) : '0';

      const moonShadowDirection = moonPhase < 0.5 ? -1 : 1;
      const moonShadowOffset = (1 - Math.cos(2 * Math.PI * moonPhase)) * celestialRadius * moonShadowDirection;
      moon.style.setProperty('--moon-shadow-shift', `${moonShadowOffset}px`);
      moon.style.boxShadow = `0 0 ${6 + moonIllumination * 16}px rgba(255, 248, 200, ${0.06 + moonIllumination * 0.18})`;
    }

    function toggleTheme() {
      themeMode = 'manual';
      themeAutoButton.hidden = false;
      const nextTheme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(nextTheme);
    }

    function useAutoTheme() {
      themeMode = 'auto';
      themeAutoButton.hidden = true;
      updateDeviceTimeAndTheme();
    }

    updateDeviceTimeAndTheme();
    window.setInterval(updateDeviceTimeAndTheme, 1000);
    window.addEventListener('resize', updateDeviceTimeAndTheme);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) updateDeviceTimeAndTheme();
    });

    const imageZoomModal = document.getElementById('image-zoom-modal');
    const imageZoomContent = document.getElementById('image-zoom-content');
    let lastZoomedImage = null;
    const instructionVideoModal = document.getElementById('instruction-video-modal');
    const instructionVideo = document.getElementById('instruction-video');

    function openInstructionVideo(videoSource) {
      if (!videoSource) throw new Error('An instruction video source is required.');
      const currentPageVideo = document.querySelector('.page.active video');
      if (currentPageVideo && currentPageVideo.getAttribute('src') === videoSource) {
        currentPageVideo.pause();
      }
      instructionVideo.src = videoSource;
      instructionVideo.loop = videoSource === 'video/disconnect.mp4';
      instructionVideo.load();
      instructionVideoModal.hidden = false;
      instructionVideo.currentTime = 0;
      const requestFullscreen = instructionVideoModal.requestFullscreen
        ? instructionVideoModal.requestFullscreen.bind(instructionVideoModal)
        : instructionVideo.webkitEnterFullscreen?.bind(instructionVideo);

      if (requestFullscreen) {
        const fullscreenRequest = requestFullscreen();
        if (fullscreenRequest && typeof fullscreenRequest.catch === 'function') {
          fullscreenRequest.catch(error => {
            console.warn('Full-screen video is unavailable; using the in-page full-screen player.', error);
          });
        }
      }

      const playRequest = instructionVideo.play();
      if (playRequest) {
        playRequest.catch(error => {
          if (error.name !== 'AbortError') {
            console.error(`Unable to play instruction video: ${instructionVideo.currentSrc}`, error);
          }
        });
      }
    }

    function closeInstructionVideo() {
      if (instructionVideoModal.hidden) return;
      instructionVideo.pause();
      instructionVideo.currentTime = 0;
      instructionVideoModal.hidden = true;
      if (document.fullscreenElement === instructionVideoModal) {
        document.exitFullscreen().catch(error => {
          console.error('Unable to exit full-screen video.', error);
        });
      }
    }

    instructionVideo.addEventListener('webkitendfullscreen', closeInstructionVideo);

    document.addEventListener('click', event => {
      const card = event.target.closest('.page .choice-card');
      const cardImage = card?.querySelector('img:not(.no-zoom)');
      const imageRect = cardImage?.getBoundingClientRect();
      const tappedCardImage = imageRect
        && event.clientX >= imageRect.left
        && event.clientX <= imageRect.right
        && event.clientY >= imageRect.top
        && event.clientY <= imageRect.bottom
        ? cardImage
        : null;
      const image = event.target.closest('.page img:not(.no-zoom)') || tappedCardImage;
      if (image) {
        lastZoomedImage = image;
        imageZoomContent.src = image.currentSrc || image.src;
        imageZoomContent.alt = image.alt;
        if (image.closest('#trouble-3')) {
          const [focusX = 50, focusY = 50] = (image.dataset.zoomFocus || '50 50').split(/\s+/).map(Number);
          const shiftX = (50 - focusX) * 2.5;
          const shiftY = (50 - focusY) * 2.5;
          imageZoomContent.style.transform = `translate(${shiftX}%, ${shiftY}%) scale(2.5)`;
        } else {
          imageZoomContent.style.removeProperty('transform');
        }
        imageZoomModal.hidden = false;
        imageZoomModal.querySelector('.image-zoom-close').focus();
        return;
      }

      if (event.target === imageZoomModal || event.target.closest('[data-close-image-zoom]')) {
        closeImageZoom();
      }

      if (event.target === instructionVideoModal || event.target.closest('[data-close-instruction-video]')) {
        closeInstructionVideo();
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeImageZoom();
      if (event.key === 'Escape') closeInstructionVideo();
    });

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && !instructionVideoModal.hidden) {
        closeInstructionVideo();
      }
    });

    function closeImageZoom() {
      if (imageZoomModal.hidden) return;
      imageZoomModal.hidden = true;
      imageZoomContent.removeAttribute('src');
      imageZoomContent.style.removeProperty('transform');
      if (lastZoomedImage && document.contains(lastZoomedImage)) lastZoomedImage.focus();
      lastZoomedImage = null;
    }

    function resetTroubleshootingProgress() {
      document.querySelectorAll('#trouble-1 .choice-card').forEach(item => item.classList.remove('selected'));
      document.getElementById('wifi-warning').style.display = 'none';
      document.getElementById('trouble-next-1').style.display = 'none';

      document.querySelectorAll('#trouble-2 .credential-choice-card').forEach(card => {
        card.classList.remove('selected');
        card.setAttribute('aria-pressed', 'false');
        card.querySelector('.credential-card-front').setAttribute('aria-hidden', 'false');
        card.querySelector('.credential-card-back').setAttribute('aria-hidden', 'true');
      });
      document.getElementById('trouble-next-2').style.display = 'none';

      document.querySelectorAll('#trouble-3 .service-state-choice').forEach(card => {
        card.classList.remove('selected');
        card.setAttribute('aria-pressed', 'false');
        const front = card.querySelector('.service-choice-front');
        const back = card.querySelector('.service-choice-back');
        if (front) front.setAttribute('aria-hidden', 'false');
        if (back) back.setAttribute('aria-hidden', 'true');
      });
      const serviceAction = document.getElementById('service-action');
      serviceAction.replaceChildren();
      serviceAction.style.display = 'none';
      document.getElementById('trouble-next-3').style.display = 'none';

      document.getElementById('service-start-confirmation').hidden = true;
      document.getElementById('trouble-next-5-1').setAttribute('aria-expanded', 'false');
      document.getElementById('service-start-reminder').hidden = true;

      closeImageZoom();
      closeInstructionVideo();
    }

    function selectWifi(card, status) {
      document.querySelectorAll('#trouble-1 .choice-card').forEach(item => item.classList.remove('selected'));
      card.classList.add('selected');
      const warning = document.getElementById('wifi-warning');
      const next = document.getElementById('trouble-next-1');

      if (status === 'off') {
        warning.style.display = 'block';
        next.style.display = 'none';
      } else {
        warning.style.display = 'none';
        next.style.display = 'block';
      }
    }

    function selectCredential(card) {
      document.querySelectorAll('#trouble-2 .credential-choice-card').forEach(item => {
        const selected = item === card;
        item.classList.toggle('selected', selected);
        item.setAttribute('aria-pressed', String(selected));
        item.querySelector('.credential-card-front').setAttribute('aria-hidden', String(selected));
        item.querySelector('.credential-card-back').setAttribute('aria-hidden', String(!selected));
      });
      const next = document.getElementById('trouble-next-2');
      next.style.display = 'block';
    }

    function selectService(card, status) {
      document.querySelectorAll('#trouble-3 .service-state-choice').forEach(item => {
        const selected = item === card;
        item.classList.toggle('selected', selected);
        item.setAttribute('aria-pressed', String(selected));
        const front = item.querySelector('.service-choice-front');
        const back = item.querySelector('.service-choice-back');
        if (front) front.setAttribute('aria-hidden', String(selected));
        if (back) back.setAttribute('aria-hidden', String(!selected));
      });
      card.classList.add('selected');
      const action = document.getElementById('service-action');
      const next = document.getElementById('trouble-next-3');

      if (status === 'start') {
        action.replaceChildren();
        action.style.display = 'none';
      } else {
        action.style.display = 'block';
        action.innerHTML = '<strong>Гүйцэтгэх үйлдэл:</strong> Үйлчилгээ гацсан байх магадлалтай тул эхлээд зүүн талын <strong>"Stop the service"</strong> товчлуур дээр дарж үйлчилгээг бүрэн зогсооно.<br><br>Үүний дараа үйлчилгээ бүрэн зогсож, таны компьютерын дэлгэц шинэчлэгдэн доорх зураг шиг буцаад <strong>"Start"</strong> төлөвтэй болж харагдах ёстой.<div class="wide-media"><img src="src/service/services_start.png" alt="Үйлчилгээ зогссоны дараах төлөв" data-zoom-focus="10 15"></div>Үүний дараа зүүн талын <strong>"Start the service"</strong> товчийг дахин дарж үйлчилгээгээ дахин ажиллуулаад доорх "Алхам 4" товчийг дарж шилжинэ үү.';
      }
      next.style.display = 'block';
    }

    function showServiceStartConfirmation() {
      document.getElementById('service-start-confirmation').hidden = false;
      document.getElementById('trouble-next-5-1').setAttribute('aria-expanded', 'true');
      document.querySelector('#service-start-confirmation .primary-btn').focus();
    }

    function showServiceStartReminder() {
      document.getElementById('service-start-reminder').hidden = false;
    }

    function confirmServiceStarted() {
      document.getElementById('service-start-confirmation').hidden = true;
      document.getElementById('trouble-next-5-1').setAttribute('aria-expanded', 'false');
      document.getElementById('service-start-reminder').hidden = true;
      showPage('trouble-6');
    }

    function showCompletionNotice() {
      document.getElementById('completion-dialog').showModal();
    }

    function returnToHomeAfterCompletion() {
      document.getElementById('completion-dialog').close();
      showPage('home');
    }

    function showPage(pageId) {
      const page = document.getElementById(pageId);
      if (!page) throw new Error(`Page not found: ${pageId}`);
      if (pageId === 'home') resetTroubleshootingProgress();
      document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
      page.classList.add('active');
      document.body.dataset.page = pageId === 'home' ? 'home' : 'guide';
      document.querySelectorAll('.page video').forEach(video => {
        if (!page.contains(video)) {
          video.pause();
          return;
        }

        video.muted = true;
        video.currentTime = 0;
        const playPromise = video.play();
        if (playPromise) {
          playPromise.catch(error => {
            if (error.name !== 'AbortError') {
              console.error(`Unable to autoplay video: ${video.currentSrc}`, error);
            }
          });
        }
      });
      if (pageId === 'home') {
        document.querySelector('#home .menu-btn').focus();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    window.addEventListener('pageshow', () => showPage('home'));
