import './style.css';
import * as Phaser from 'phaser';

class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 🧩 1. CARGA DE ARCHIVOS
  // ╚══════════════════════════════════════════════════════════════╝
  preload() {
    this.load.tilemapTiledJSON('mapa_demo', '/maps/mapa_demo.json');
    this.load.image('tiles_demo', '/tilesets/tiles_demo.png');
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 🏗️ 2. CREACIÓN GENERAL DEL JUEGO
  // ╚══════════════════════════════════════════════════════════════╝
  create() {
    this.cameras.main.setBackgroundColor('#1b1f2a');

    // ─────────────────────────────────────────────
    // 🗺️ MAPA Y TILESET
    // ─────────────────────────────────────────────
    this.map = this.make.tilemap({ key: 'mapa_demo' });

    const tilesetName = this.map.tilesets[0].name;
    const tileset = this.map.addTilesetImage(tilesetName, 'tiles_demo');

    // ─────────────────────────────────────────────
    // 🧱 CAPAS LÓGICAS DEL MAPA
    // ─────────────────────────────────────────────
    this.baseLayer = this.map.createLayer('base', tileset, 0, 0);
    this.terrainLayer = this.map.createLayer('cespedyagua', tileset, 0, 0);
    this.obstacleLayer = this.map.createLayer('obstaculo', tileset, 0, 0);

    this.baseLayer.setVisible(false);
    this.terrainLayer.setVisible(false);
    this.obstacleLayer.setVisible(false);

    // ─────────────────────────────────────────────
    // 🔁 MAPA INFINITO VISUAL
    // ─────────────────────────────────────────────
    this.visualMapCopies = [];
    this.createVisualMapCopies();

    // ─────────────────────────────────────────────
    // 🧍 JUGADOR TEMPORAL
    // ─────────────────────────────────────────────
    this.player = this.add.circle(0, 600, 10, 0xffffff);
    this.player.setDepth(999);

    // ─────────────────────────────────────────────
    // 🎥 CÁMARA
    // ─────────────────────────────────────────────
    this.cameras.main.startFollow(this.player);

    // 📝 EDITAR AQUÍ:
    // Zoom de cámara.
    // Más alto = más cerca.
    this.cameras.main.setZoom(1.5);

    // ─────────────────────────────────────────────
    // 🎮 CONTROLES
    // ─────────────────────────────────────────────
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D');
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    // ─────────────────────────────────────────────
    // 🧍 ESTADO DEL JUGADOR
    // ─────────────────────────────────────────────
    this.lastMoveX = 0;
    this.lastMoveY = 1;
    this.isJumping = false;
    this.playerHeight = 0;

    // ─────────────────────────────────────────────
    // ❤️ COMBATE
    // ─────────────────────────────────────────────
    this.playerHP = 5;

    this.playerBullets = [];
    this.enemies = [];
    this.enemyBullets = [];

    // ✅ UI fija en HTML.
    // No la afecta el zoom de Phaser.
    this.createHPUI();

    // Click izquierdo = disparo hacia el mouse.
    this.input.on('pointerdown', (pointer) => {
      this.shootPlayerBullet(pointer.worldX, pointer.worldY);
    });

    // 📝 EDITAR AQUÍ:
    // delay = cada cuánto aparece un enemigo.
    this.time.addEvent({
      delay: 1500,
      loop: true,
      callback: () => {
        this.spawnEnemy();
      }
    });

    this.updateVisualMapCopies();
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // ❤️ 3. UI FIJA DE VIDA
  // ╚══════════════════════════════════════════════════════════════╝
  createHPUI() {
    // Borra uno anterior si recargas escena.
    const oldHP = document.getElementById('game-hp-ui');
    if (oldHP) oldHP.remove();

    this.hpElement = document.createElement('div');
    this.hpElement.id = 'game-hp-ui';
    this.hpElement.textContent = `HP: ${this.playerHP}`;

    Object.assign(this.hpElement.style, {
      position: 'fixed',
      top: '20px',
      left: '20px',
      zIndex: '999999',
      color: '#ffffff',
      fontFamily: 'Arial, sans-serif',
      fontSize: '28px',
      fontWeight: '700',
      textShadow: '0 2px 0 #000, 2px 0 0 #000, -2px 0 0 #000, 0 -2px 0 #000',
      pointerEvents: 'none',
      userSelect: 'none'
    });

    document.body.appendChild(this.hpElement);
  }

  updateHPUI() {
    if (!this.hpElement) return;
    this.hpElement.textContent = `HP: ${this.playerHP}`;
  }

  setDefeatUI() {
    if (!this.hpElement) return;
    this.hpElement.textContent = 'DERROTA';
    this.hpElement.style.color = '#ff4444';
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 🔄 4. LOOP PRINCIPAL
  // ╚══════════════════════════════════════════════════════════════╝
  update() {
    const { moveX, moveY } = this.getMovementInput();

    if (!this.isJumping) {
      if (moveX !== 0 || moveY !== 0) {
        this.lastMoveX = moveX;
        this.lastMoveY = moveY;
      }

      if (Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
        this.jumpForward();
      } else {
        this.walk(moveX, moveY);
      }
    }

    this.updateVisualMapCopies();

    this.updatePlayerBullets();
    this.updateEnemies();
    this.updateEnemyBullets();
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 🎮 5. LECTURA DE CONTROLES
  // ╚══════════════════════════════════════════════════════════════╝
  getMovementInput() {
    let moveX = 0;
    let moveY = 0;

    if (this.keys.A.isDown || this.cursors.left.isDown) moveX -= 1;
    if (this.keys.D.isDown || this.cursors.right.isDown) moveX += 1;
    if (this.keys.W.isDown || this.cursors.up.isDown) moveY -= 1;
    if (this.keys.S.isDown || this.cursors.down.isDown) moveY += 1;

    return { moveX, moveY };
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 🚶 6. MOVIMIENTO DEL JUGADOR
  // ╚══════════════════════════════════════════════════════════════╝
  walk(moveX, moveY) {
    if (moveX === 0 && moveY === 0) return;

    // 📝 EDITAR AQUÍ:
    // Velocidad arriba / velocidad suelo.
    const speed = this.playerHeight === 1 ? 1.5 : 2;

    const nextX = this.player.x + moveX * speed;
    const nextY = this.player.y + moveY * speed;

    const tile = this.baseLayer.worldToTileXY(nextX, nextY);

    const wrappedTile = this.wrapTilePosition(
      Math.floor(tile.x),
      Math.floor(tile.y)
    );

    const groundTile = this.baseLayer.getTileAt(wrappedTile.x, wrappedTile.y);
    const obstacleTile = this.obstacleLayer.getTileAt(wrappedTile.x, wrappedTile.y);

    if (!groundTile) return;

    // Abajo: no puede caminar sobre obstáculos.
    if (this.playerHeight === 0 && obstacleTile) return;

    // Arriba: solo puede caminar sobre obstáculos.
    if (this.playerHeight === 1 && !obstacleTile) return;

    this.player.x = nextX;
    this.player.y = nextY;
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 🦘 7. SALTO DEL JUGADOR
  // ╚══════════════════════════════════════════════════════════════╝
  jumpForward() {
    if (this.isJumping) return;

    const currentTile = this.baseLayer.worldToTileXY(this.player.x, this.player.y);

    const targetTileX = Math.floor(currentTile.x + this.lastMoveX);
    const targetTileY = Math.floor(currentTile.y + this.lastMoveY);

    const wrappedTile = this.wrapTilePosition(targetTileX, targetTileY);

    const groundTile = this.baseLayer.getTileAt(wrappedTile.x, wrappedTile.y);
    const obstacleTile = this.obstacleLayer.getTileAt(wrappedTile.x, wrappedTile.y);

    if (!groundTile) return;

    // Desde suelo: solo sube si hay obstáculo.
    if (this.playerHeight === 0 && !obstacleTile) return;

    // Desde arriba: solo baja si NO hay obstáculo.
    if (this.playerHeight === 1 && obstacleTile) return;

    const targetWorld = this.baseLayer.tileToWorldXY(targetTileX, targetTileY);

    const targetX = targetWorld.x + this.map.tileWidth / 2;
    const targetY = targetWorld.y + this.map.tileHeight / 2;

    this.isJumping = true;

    this.tweens.add({
      targets: this.player,
      x: targetX,
      y: targetY,

      // 📝 EDITAR AQUÍ:
      // Duración del salto.
      duration: 180,

      ease: 'Quad.easeOut',
      onComplete: () => {
        this.isJumping = false;

        this.playerHeight = obstacleTile ? 1 : 0;
        this.player.setFillStyle(this.playerHeight === 1 ? 0xffff00 : 0xffffff);

        this.player.setScale(1);
        this.updateVisualMapCopies();
      }
    });

    this.tweens.add({
      targets: this.player,

      // 📝 EDITAR AQUÍ:
      // Tamaño visual del salto.
      scale: 1.4,

      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut'
    });
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 🔁 8. CREAR COPIAS VISUALES DEL MAPA
  // ╚══════════════════════════════════════════════════════════════╝
  createVisualMapCopies() {
    for (let copyX = -1; copyX <= 1; copyX++) {
      for (let copyY = -1; copyY <= 1; copyY++) {
        const copyMap = this.make.tilemap({ key: 'mapa_demo' });

        const copyTilesetName = copyMap.tilesets[0].name;
        const copyTileset = copyMap.addTilesetImage(copyTilesetName, 'tiles_demo');

        const base = copyMap.createLayer('base', copyTileset, 0, 0);
        const terrain = copyMap.createLayer('cespedyagua', copyTileset, 0, 0);
        const obstacle = copyMap.createLayer('obstaculo', copyTileset, 0, 0);

        base.setDepth(0);
        terrain.setDepth(1);
        obstacle.setDepth(2);

        this.visualMapCopies.push({
          copyX,
          copyY,
          layers: [base, terrain, obstacle]
        });
      }
    }
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 🧭 9. ACTUALIZAR COPIAS VISUALES DEL MAPA
  // ╚══════════════════════════════════════════════════════════════╝
  updateVisualMapCopies() {
    const playerTile = this.baseLayer.worldToTileXY(this.player.x, this.player.y);

    const chunkX = Math.floor(playerTile.x / this.map.width);
    const chunkY = Math.floor(playerTile.y / this.map.height);

    for (const copy of this.visualMapCopies) {
      const mapChunkX = chunkX + copy.copyX;
      const mapChunkY = chunkY + copy.copyY;

      const position = this.getChunkWorldOffset(mapChunkX, mapChunkY);

      for (const layer of copy.layers) {
        layer.setPosition(position.x, position.y);
      }
    }
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 📐 10. POSICIÓN ISOMÉTRICA DE CADA COPIA
  // ╚══════════════════════════════════════════════════════════════╝
  getChunkWorldOffset(chunkX, chunkY) {
    const tileOffsetX = chunkX * this.map.width;
    const tileOffsetY = chunkY * this.map.height;

    return {
      x: (tileOffsetX - tileOffsetY) * (this.map.tileWidth / 2),
      y: (tileOffsetX + tileOffsetY) * (this.map.tileHeight / 2)
    };
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // ♻️ 11. REPETIR COORDENADAS LÓGICAS DEL MAPA
  // ╚══════════════════════════════════════════════════════════════╝
  wrapTilePosition(tileX, tileY) {
    return {
      x: Phaser.Math.Wrap(tileX, 0, this.map.width),
      y: Phaser.Math.Wrap(tileY, 0, this.map.height)
    };
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 🔫 12. DISPARO DEL JUGADOR
  // ╚══════════════════════════════════════════════════════════════╝
  shootPlayerBullet(targetX, targetY) {
    const bullet = this.add.circle(this.player.x, this.player.y, 4, 0x00ffcc);
    bullet.setDepth(1000);

    const angle = Phaser.Math.Angle.Between(
      this.player.x,
      this.player.y,
      targetX,
      targetY
    );

    // 📝 EDITAR AQUÍ:
    // Velocidad bala jugador.
    bullet.vx = Math.cos(angle) * 6;
    bullet.vy = Math.sin(angle) * 6;

    // 📝 EDITAR AQUÍ:
    // Alcance de bala.
    bullet.life = 90;

    this.playerBullets.push(bullet);
  }

  updatePlayerBullets() {
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const bullet = this.playerBullets[i];

      bullet.x += bullet.vx;
      bullet.y += bullet.vy;
      bullet.life--;

      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const enemy = this.enemies[j];

        const dist = Phaser.Math.Distance.Between(
          bullet.x,
          bullet.y,
          enemy.x,
          enemy.y
        );

        if (dist < 14) {
          bullet.destroy();
          enemy.destroy();

          this.playerBullets.splice(i, 1);
          this.enemies.splice(j, 1);
          break;
        }
      }

      if (!bullet.active || bullet.life <= 0) {
        if (bullet.active) bullet.destroy();
        this.playerBullets.splice(i, 1);
      }
    }
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 👾 13. ENEMIGOS
  // ╚══════════════════════════════════════════════════════════════╝
  spawnEnemy() {
    // 📝 EDITAR AQUÍ:
    // Distancia de aparición.
    const distance = 500;

    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);

    const x = this.player.x + Math.cos(angle) * distance;
    const y = this.player.y + Math.sin(angle) * distance;

    const enemy = this.add.circle(x, y, 10, 0xff3333);
    enemy.setDepth(999);

    enemy.shootCooldown = 90;

    this.enemies.push(enemy);
  }

  updateEnemies() {
    for (const enemy of this.enemies) {
      const angle = Phaser.Math.Angle.Between(
        enemy.x,
        enemy.y,
        this.player.x,
        this.player.y
      );

      // 📝 EDITAR AQUÍ:
      // Velocidad enemigo.
      enemy.x += Math.cos(angle) * 0.7;
      enemy.y += Math.sin(angle) * 0.7;

      enemy.shootCooldown--;

      if (enemy.shootCooldown <= 0) {
        this.shootEnemyBullet(enemy);

        // 📝 EDITAR AQUÍ:
        // Tiempo entre disparos enemigos.
        enemy.shootCooldown = 120;
      }
    }
  }

  // ╔══════════════════════════════════════════════════════════════╗
  // 💥 14. DISPARO ENEMIGO Y DAÑO AL JUGADOR
  // ╚══════════════════════════════════════════════════════════════╝
  shootEnemyBullet(enemy) {
    const bullet = this.add.circle(enemy.x, enemy.y, 4, 0xffcc00);
    bullet.setDepth(1000);

    const angle = Phaser.Math.Angle.Between(
      enemy.x,
      enemy.y,
      this.player.x,
      this.player.y
    );

    // 📝 EDITAR AQUÍ:
    // Velocidad bala enemiga.
    bullet.vx = Math.cos(angle) * 3;
    bullet.vy = Math.sin(angle) * 3;

    bullet.life = 160;

    this.enemyBullets.push(bullet);
  }

  updateEnemyBullets() {
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const bullet = this.enemyBullets[i];

      bullet.x += bullet.vx;
      bullet.y += bullet.vy;
      bullet.life--;

      const dist = Phaser.Math.Distance.Between(
        bullet.x,
        bullet.y,
        this.player.x,
        this.player.y
      );

      if (dist < 14) {
        bullet.destroy();
        this.enemyBullets.splice(i, 1);

        // 📝 EDITAR AQUÍ:
        // Daño recibido.
        this.playerHP--;

        this.updateHPUI();

        if (this.playerHP <= 0) {
          this.setDefeatUI();
          this.scene.pause();
        }

        continue;
      }

      if (bullet.life <= 0) {
        bullet.destroy();
        this.enemyBullets.splice(i, 1);
      }
    }
  }
}

// ╔══════════════════════════════════════════════════════════════╗
// ⚙️ 15. CONFIGURACIÓN DE PHASER
// ╚══════════════════════════════════════════════════════════════╝
const config = {
  type: Phaser.AUTO,

  width: 1280,
  height: 720,

  parent: 'app',

  backgroundColor: '#1b1f2a',

  scene: [GameScene],

  pixelArt: true
};

new Phaser.Game(config);