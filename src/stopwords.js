// Default stop words (ru / en / uk / de). Users can extend the list in settings.
const RU = `и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее её мне было вот от меня еще ещё нет о из ему
теперь когда даже ну вдруг ли если уже или ни быть был него до вас нибудь опять уж вам ведь там потом себя ничего ей может они тут где есть надо
ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под будет ж тогда кто этот того потому этого какой совсем ним здесь этом один
почти мой тем чтобы нее неё сейчас были куда зачем всех никогда можно при наконец два об другой хоть после над больше тот через эти нас про всего
них какая много разве три эту моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя такой им более всегда конечно всю между это эта
просто очень типа тебе твой ваш наш свой весь вся всё эти такая такие такое которые который которая были была было буду будем будут
щас ща кст короче вообще блин ага угу окей ладно норм пока привет спасибо пожалуйста давай давайте тип чет что-то чё че шо это-то либо
меня тебя него неё нас вас них мной тобой нами вами ними чтото кстати наверное может быть нужно надо хочу хочешь могу можешь знаю знаешь
думаю будешь была есть нету тоже также еще уже вроде прям прямо тут там туда сюда когда тогда потом сейчас сегодня завтра вчера`;

const EN = `the a an and or but if then else for of to in on at by with from up down out over under again further once here there when where why how
all any both each few more most other some such no nor not only own same so than too very can will just don should now is are was were be been being
have has had having do does did doing would could ought i me my myself we our ours ourselves you your yours yourself he him his himself she her hers
herself it its itself they them their theirs themselves what which who whom this that these those am about against between into through during before
after above below off also yes yeah ok okay lol got get like one know think really well going want still thing things much https http www com
dont im ive youre thats cant didnt isnt its let lets gonna wanna`;

const UK = `і й та але що як це він вона воно вони ми ви ти я не ні так вже ще або чи бо до від для при про під над без через після перед між
його її їх мене тебе нас вас мені тобі нам вам там тут де коли чому тому тоді зараз дуже просто теж також був була було були буде є нема
цей ця ці той те ті який яка які свій весь все всі щоб якщо хоч навіть лише тільки можна треба`;

const DE = `der die das den dem des ein eine einer eines einem einen und oder aber wenn dann weil dass daß als wie wo was wer ich du er sie es wir ihr
mich dich sich uns euch mir dir ihm ihn ihnen mein dein sein unser euer nicht kein keine ja nein doch auch noch schon nur sehr mehr
ist sind war waren bin bist seid sein habe hast hat haben hatte hatten wird werden wurde kann kannst können muss müssen soll sollen will wollen
für mit von zu zum zur aus bei nach vor über unter auf an in im am um durch gegen ohne bis so da hier dort jetzt heute morgen gestern
mal halt eben also gut okay bitte danke`;

const DEFAULT_STOP_WORDS = Array.from(
    new Set(`${RU} ${EN} ${UK} ${DE}`.split(/\s+/).map((w) => w.trim().toLowerCase()).filter(Boolean))
);

module.exports = { DEFAULT_STOP_WORDS };
