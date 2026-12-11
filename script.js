import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signInWithPopup,
  GoogleAuthProvider, signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore, collection, addDoc, getDocs,
  query, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "VOTRE_CLE",
  authDomain: "VOTRE_PROJET.firebaseapp.com",
  projectId: "VOTRE_PROJET",
  storageBucket: "VOTRE_PROJET.appspot.com",
  messagingSenderId: "VOTRE_ID",
  appId: "VOTRE_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ---------- Données ----------
const niches = [
  "Productivité et organisation",
  "Cuisine et recettes locales",
  "Fitness à la maison",
  "Finances personnelles",
  "Apprentissage des langues",
  "Business en ligne pour débutants"
];

const parcours = {
  "Ebook": [
    "Choisir la niche",
    "Définir le public cible",
    "Écrire le plan",
    "Rédiger les chapitres avec l'IA",
    "Créer la couverture",
    "Exporter en PDF et publier"
  ],
  "Formation en ligne": [
    "Choisir la niche",
    "Définir le public cible",
    "Structurer les modules et les leçons",
    "Préparer les vidéos ou les supports",
    "Créer la couverture",
    "Exporter en PDF et publier"
  ],
  "Template": [
    "Choisir la niche",
    "Définir le public cible",
    "Concevoir le modèle",
    "Créer la couverture",
    "Exporter en PDF et publier"
  ]
};

let nicheChoisie = "";

// ---------- Utilitaires ----------
const $ = (id) => document.getElementById(id);

function afficherPage(nom) {
  ["niches", "produit", "guide", "creations"].forEach((p) => {
    $("page-" + p).classList.toggle("cache", p !== nom);
  });
  if (nom === "creations") chargerCreations();
}

// ---------- Connexion ----------
function montrerErreur(e) {
  $("erreur").textContent = e.message;
}

$("btn-connexion").onclick = () =>
  signInWithEmailAndPassword(auth, $("email").value, $("mdp").value)
    .catch(montrerErreur);

$("btn-inscription").onclick = () =>
  createUserWithEmailAndPassword(auth, $("email").value, $("mdp").value)
    .catch(montrerErreur);

$("btn-google").onclick = () =>
  signInWithPopup(auth, new GoogleAuthProvider()).catch(montrerErreur);

$("btn-deconnexion").onclick = () => signOut(auth);

onAuthStateChanged(auth, (user) => {
  $("ecran-connexion").classList.toggle("cache", !!user);
  $("ecran-app").classList.toggle("cache", !user);
  if (user) {
    afficherNiches();
    afficherPage("niches");
  }
});

document.querySelectorAll("nav button[data-page]").forEach((b) => {
  b.onclick = () => {
    if (b.dataset.page === "produit") afficherProduits();
    afficherPage(b.dataset.page);
  };
});

// ---------- Niches ----------
function afficherNiches() {
  $("page-niches").innerHTML = "<h2>Niches du moment</h2><br>";
  niches.forEach((n) => {
    const carte = document.createElement("div");
    carte.className = "carte";
    carte.innerHTML = `<h3>${n}</h3><p>Niche populaire du moment</p>`;
    carte.onclick = () => {
      nicheChoisie = n;
      afficherProduits();
      afficherPage("produit");
    };
    $("page-niches").appendChild(carte);
  });
}

// ---------- Choix du produit ----------
function afficherProduits() {
  const zone = $("page-produit");
  zone.innerHTML = "<h2>Choisissez votre type de produit</h2><br>";
  if (nicheChoisie) {
    zone.innerHTML += `<p>Niche : <b>${nicheChoisie}</b></p><br>`;
  }
  Object.keys(parcours).forEach((type) => {
    const carte = document.createElement("div");
    carte.className = "carte";
    carte.innerHTML =
      `<h3>${type}</h3><p>${parcours[type].length} étapes guidées</p>`;
    carte.onclick = () => demarrerGuide(type);
    zone.appendChild(carte);
  });
}

// ---------- Guide étape par étape ----------
let guide = null;

function demarrerGuide(type) {
  guide = {
    type,
    etapes: parcours[type],
    contenus: parcours[type].map(() => ""),
    index: 0,
    titre: ""
  };
  afficherGuide();
  afficherPage("guide");
}

function afficherGuide() {
  const g = guide;
  const derniere = g.index === g.etapes.length - 1;
  const pourcent = ((g.index + 1) / g.etapes.length) * 100;
  $("page-guide").innerHTML = `
    <h2>${g.type}</h2>
    <div class="barre"><div style="width:${pourcent}%"></div></div>
    <input id="g-titre" placeholder="Titre de votre produit" value="${g.titre}">
    <p>Étape ${g.index + 1} sur ${g.etapes.length}</p>
    <h3>${g.etapes[g.index]}</h3><br>
    <textarea id="g-texte" placeholder="Écrivez ici votre travail pour cette étape">${g.contenus[g.index]}</textarea>
    <div class="boutons-guide">
      <button id="g-prec" class="secondaire">Précédent</button>
      <button id="g-suiv">${derniere ? "Terminer et enregistrer" : "Suivant"}</button>
    </div>`;

  const sauver = () => {
    g.titre = $("g-titre").value;
    g.contenus[g.index] = $("g-texte").value;
  };

  $("g-prec").onclick = () => {
    sauver();
    if (g.index > 0) g.index--;
    afficherGuide();
  };

  $("g-suiv").onclick = async () => {
    sauver();
    if (derniere) {
      await enregistrerCreation();
      afficherPage("creations");
    } else {
      g.index++;
      afficherGuide();
    }
  };
}

// ---------- Créations ----------
async function enregistrerCreation() {
  const uid = auth.currentUser.uid;
  await addDoc(collection(db, "utilisateurs", uid, "creations"), {
    titre: guide.titre || "Sans titre",
    type: guide.type,
    niche: nicheChoisie,
    etapes: guide.etapes,
    contenus: guide.contenus,
    date: serverTimestamp()
  });
}

async function chargerCreations() {
  const zone = $("page-creations");
  zone.innerHTML = "<h2>Mes créations</h2><br>";
  const uid = auth.currentUser.uid;
  const q = query(
    collection(db, "utilisateurs", uid, "creations"),
    orderBy("date", "desc")
  );
  const resultat = await getDocs(q);
  if (resultat.empty) {
    zone.innerHTML += "<p>Aucune création pour le moment.</p>";
    return;
  }
  resultat.forEach((d) => {
    const c = d.data();
    const carte = document.createElement("div");
    carte.className = "carte";
    carte.innerHTML = `<h3>${c.titre}</h3><p>${c.type}</p>`;
    carte.onclick = () => afficherDetail(c);
    zone.appendChild(carte);
  });
}

function afficherDetail(c) {
  const zone = $("page-creations");
  let html = `<h2>${c.titre}</h2><br>`;
  c.etapes.forEach((e, i) => {
    html += `<h3>${e}</h3><p>${(c.contenus[i] || "").replace(/\n/g, "<br>")}</p><hr><br>`;
  });
  html += `<button id="retour" class="secondaire">Retour</button>`;
  zone.innerHTML = html;
  $("retour").onclick = chargerCreations;
}