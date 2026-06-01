#создай игру "Лабиринт"!
from pygame import *
class GameSprite(sprite.Sprite):
    def __init__(self,player_image,player_x,player_y,player_speed):
        super().__init__()
        self.image = transform.scale(image.load(player_image),(50,50))
        self.speed = player_speed
        self.rect = self.image.get_rect()
        self.rect.x = player_x
        self.rect.y = player_y
    def reset(self):
        wind.blit(self.image,(self.rect.x,self.rect.y))
class Player(GameSprite):
    def update(self):
        keys  = key.get_pressed()
        if keys[K_LEFT] and self.rect.x > 5:
            self.rect.x -= self.speed
        if keys[K_RIGHT] and self.rect.x < 700 - 80:
            self.rect.x += self.speed
        if keys[K_UP] and self.rect.y > 5:
            self.rect.y -= self.speed
        if keys[K_DOWN] and self.rect.y < 500 - 80:
            self.rect.y += self.speed
class Enemy(GameSprite):
    direction = 'left'
    def update(self):
        if self.rect.x <= 470:
            self.direction = 'right'
        if self.rect.x >= 700 - 85:
            self.direction = 'left'
        if self.direction == 'left':
            self.rect.x -= self.speed
        else:
            self.rect.x += self.speed
class Enemys(GameSprite):
    def __init__ (self,player_image,player_x,player_y,player_speed):
        super().__init__(player_image,player_x,player_y,player_speed)
        self.direction = 'up'
    def update(self):
        if  self.direction == 'up':
            self.rect.y -= self.speed 
            if self.rect.y <= 235:
                self.direction = 'right'
        if self.direction == 'right':
            self.rect.x += self.speed
            if self.rect.x >= 200:
                self.direction = 'left'
        if self.direction == 'left':
            self.rect.x -= self.speed
            if self.rect.x <= 120:
                self.direction = 'down'
        if self.direction == 'down':
            self.rect.y += self.speed
            if self.rect.y >= 420:
                self.direction = 'up'
class Wall(sprite.Sprite):
    def __init__(self,color_1,color_2,color_3,wall_x,wall_y,wall_widht,wall_height):
        super().__init__()
        self.color_1 = color_1
        self.color_2 = color_2
        self.color_3 = color_3
        self.widht = wall_widht
        self.height = wall_height
        self.image = Surface((self.widht,self.height))
        self.image.fill((color_1,color_2,color_3))
        self.rect = self.image.get_rect()
        self.rect.x = wall_x
        self.rect.y = wall_y
    def draw_wall(self):
        wind.blit(self.image,(self.rect.x,self.rect.y))
wind = display.set_mode((700,500))
display.set_caption('Лабиринт')
background = transform.scale(image.load('background.jpg'),(700,500))
clock = time.Clock()
FPS = 60
game = True
mixer.init()
mixer.music.load('jungles.ogg')
money = mixer.Sound('money.ogg')
kick = mixer.Sound('kick.ogg')
mixer.music.set_volume(0.3)
mixer.music.play()
font.init()
font = font.SysFont('Inter',70)
win = font.render('YOU WIN!',True,(255,215,0))
lose = font.render('YOU LOSER!',True,(255,215,0))
finish = False
player8 = Enemys('Krobus_Trenchcoat.png',120,420,2)
player1 = Player('Vincent_Icon.png',65,65,4)
player2 = Enemy('Krobus_Trenchcoat.png',420,270,3)
player3 = GameSprite('Diamond.png',250,60,0)
player5 = GameSprite('Elvish_Jewelry.png',280,15,0)
player6 = GameSprite('Treasure_Chest.png',200,35,0)
player7 = GameSprite('Artifact_Trove.png',320,60,0)
player4 = GameSprite('Emerald.png',70,420,0)
w1 = Wall(150,250,50,90,150,10,100)
w2 = Wall(150,250,50,40,250,60,10)
w3 = Wall(150,250,50,40,250,10,100)
w4 = Wall(150,250,50,40,350,70,10)
w5 = Wall(150,250,50,100,350,10,70)
w6= Wall(150,250,50,40,410,70,10)
w7= Wall(150,250,50,40,410,10,70)
w8 =Wall(150,250,50,40,470,150,10)
w9 = Wall(150,250,50,190,300,10,170)
w10 =Wall(150,250,50,190,300,100,10)
w11 =Wall(150,250,50,290,200,10,100)
w12=Wall(150,250,50,290,200,70,10)
w13=Wall(150,250,50,360,200,10,150)
w14=Wall(150,250,50,240,350,120,10)
w15=Wall(150,250,50,240,350,10,100)
w16=Wall(150,250,50,240,450,290,10)
w17=Wall(150,250,50,440,350,120,10)
w18=Wall(150,250,50,440,120,10,230)
w19=Wall(150,250,50,220,120,220,10)
w20=Wall(150,250,50,210,120,10,110)
w21=Wall(150,250,50,170,220,50,10)
w22=Wall(150,250,50,170,10,10,210)
while game:
    for e in event.get():
        if e.type == QUIT:
            game = False
    if finish != True:
        wind.blit(background,(0,0))
        player1.update()
        player1.reset()
        player2.update()
        player2.reset()
        player3.reset()
        player3.update()
        player4.reset()
        player4.update()
        player5.reset()
        player5.update()
        player6.reset()
        player6.update()
        player7.reset()
        player7.update()
        player8.update()
        player8.reset()
        w1.draw_wall()
        w2.draw_wall()
        w3.draw_wall()
        w4.draw_wall()
        w5.draw_wall()
        w6.draw_wall()
        w7.draw_wall()
        w8.draw_wall()
        w9.draw_wall()
        w10.draw_wall()
        w11.draw_wall()
        w12.draw_wall()
        w13.draw_wall()
        w14.draw_wall()
        w15.draw_wall()
        w16.draw_wall()
        w17.draw_wall()
        w18.draw_wall()
        w19.draw_wall()
        w20.draw_wall()
        w21.draw_wall()
        w22.draw_wall()
        if sprite.collide_rect(player1,player3):
            wind.blit(win,(200,200))
            fiinsh = True
            money.play()
        if sprite.collide_rect(player1,player2) or sprite.collide_rect(player1,player8) or sprite.collide_rect(player1,w1) or sprite.collide_rect(player1,w2) or sprite.collide_rect(player1,w3) or sprite.collide_rect(player1,w4) or sprite.collide_rect(player1,w5) or sprite.collide_rect(player1,w6) or sprite.collide_rect(player1,w7) or sprite.collide_rect(player1,w8) or sprite.collide_rect(player1,w9) or sprite.collide_rect(player1,w10) or sprite.collide_rect(player1,w11) or sprite.collide_rect(player1,w12) or sprite.collide_rect(player1,w13) or sprite.collide_rect(player1,w14) or sprite.collide_rect(player1,w15) or sprite.collide_rect(player1,w16) or sprite.collide_rect(player1,w17) or sprite.collide_rect(player1,w18) or sprite.collide_rect(player1,w19) or sprite.collide_rect(player1,w20) or sprite.collide_rect(player1,w21) or sprite.collide_rect(player1,w22):
            finish = True
            wind.blit(lose,(200,200))
            kick.play()
    display.update()
    clock.tick(FPS)
    
