const viewLogin = document.getElementById('view-login');
const viewList = document.getElementById('view-list');
const viewDetail = document.getElementById('view-detail');

const loginForm = document.getElementById('login-form');
const btnLogout = document.getElementById('btn-logout');
const btnBack = document.getElementById('btn-back');
const pokemonGrid = document.getElementById('pokemon-grid');
const searchInput = document.getElementById('search-input');
const resultCount = document.getElementById('result-count');

const detailName = document.getElementById('detail-name');
const detailImg = document.getElementById('detail-image');
const detailDesc = document.getElementById('detail-description');
const detailTypes = document.getElementById('detail-types');

const POKEMON_LIMIT = 60;
let pokemonCache = [];

function showView(viewToShow) {
    [viewLogin, viewList, viewDetail].forEach((view) => {
        view.classList.remove('active');
        view.classList.add('hidden');
    });

    viewToShow.classList.remove('hidden');
    viewToShow.classList.add('active');
}

function cleanText(text) {
    return text.replace(/[\f\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function toSentenceCase(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

function extractDescription(entries) {
    const esEntry = entries.find((entry) => entry.language.name === 'es');
    const enEntry = entries.find((entry) => entry.language.name === 'en');
    const fallback = esEntry || enEntry;
    return fallback ? cleanText(fallback.flavor_text) : 'Descripción no disponible.';
}

function extractIdFromUrl(url) {
    return Number(url.split('/').filter(Boolean).pop());
}

function updateResultCount(count) {
    resultCount.textContent = `Mostrando ${count} Pokémon`;
}

function createTypeBadge(typeName) {
    const badge = document.createElement('span');
    badge.classList.add('badge');
    badge.textContent = typeName;
    return badge;
}

function createPokemonCard(pokemon) {
    const card = document.createElement('article');
    card.classList.add('poke-card');

    const image = document.createElement('img');
    image.src = pokemon.image;
    image.alt = `Pokemon ${pokemon.name}`;

    const title = document.createElement('h3');
    title.textContent = pokemon.name;

    const description = document.createElement('p');
    description.textContent = pokemon.shortDescription;

    const meta = document.createElement('div');
    meta.classList.add('poke-meta');
    pokemon.types.forEach((type) => {
        meta.appendChild(createTypeBadge(type));
    });

    card.append(image, title, description, meta);
    card.addEventListener('click', () => loadPokemonDetail(pokemon.id));

    return card;
}

function renderPokemons(term = '') {
    const normalizedTerm = term.toLowerCase().trim();
    const filtered = pokemonCache.filter((pokemon) => {
        return (
            pokemon.name.toLowerCase().includes(normalizedTerm) ||
            pokemon.description.toLowerCase().includes(normalizedTerm) ||
            pokemon.types.some((type) => type.includes(normalizedTerm))
        );
    });

    pokemonGrid.innerHTML = '';
    updateResultCount(filtered.length);

    if (!filtered.length) {
        const empty = document.createElement('p');
        empty.classList.add('empty-state');
        empty.textContent = 'No se encontraron Pokémon con ese criterio.';
        pokemonGrid.appendChild(empty);
        return;
    }

    filtered.forEach((pokemon) => {
        pokemonGrid.appendChild(createPokemonCard(pokemon));
    });
}

async function fetchPokemonCardData(basePokemon) {
    const id = extractIdFromUrl(basePokemon.url);
    const [pokemonRes, speciesRes] = await Promise.all([
        fetch(`https://pokeapi.co/api/v2/pokemon/${id}`),
        fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}`)
    ]);

    if (!pokemonRes.ok || !speciesRes.ok) {
        throw new Error('No fue posible obtener datos del pokemon.');
    }

    const pokemonData = await pokemonRes.json();
    const speciesData = await speciesRes.json();

    const description = extractDescription(speciesData.flavor_text_entries);
    const artwork = pokemonData.sprites.other['official-artwork'].front_default;

    return {
        id,
        name: toSentenceCase(basePokemon.name),
        image: artwork || pokemonData.sprites.front_default,
        types: pokemonData.types.map((item) => item.type.name),
        description,
        shortDescription: description.length > 96 ? `${description.slice(0, 96)}...` : description
    };
}

async function loadPokemons() {
    pokemonGrid.innerHTML = '<p class="empty-state">Cargando Pokédex...</p>';

    try {
        const response = await fetch(`https://pokeapi.co/api/v2/pokemon?limit=${POKEMON_LIMIT}`);
        const data = await response.json();

        const cards = await Promise.allSettled(data.results.map(fetchPokemonCardData));
        pokemonCache = cards
            .filter((result) => result.status === 'fulfilled')
            .map((result) => result.value)
            .sort((a, b) => a.id - b.id);

        renderPokemons();
    } catch (error) {
        pokemonGrid.innerHTML = '<p class="empty-state">Error al cargar la API.</p>';
        updateResultCount(0);
        console.error(error);
    }
}

function loadPokemonDetail(id) {
    const pokemon = pokemonCache.find((item) => item.id === id);
    if (!pokemon) {
        return;
    }

    showView(viewDetail);
    detailName.textContent = `${pokemon.name} #${pokemon.id}`;
    detailImg.src = pokemon.image;
    detailImg.alt = `Imagen de ${pokemon.name}`;
    detailDesc.textContent = pokemon.description;
    detailTypes.innerHTML = '';
    pokemon.types.forEach((type) => {
        detailTypes.appendChild(createTypeBadge(type));
    });
}

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    showView(viewList);

    if (!pokemonCache.length) {
        await loadPokemons();
    }
});

btnLogout.addEventListener('click', () => {
    searchInput.value = '';
    showView(viewLogin);
});

btnBack.addEventListener('click', () => {
    showView(viewList);
});

searchInput.addEventListener('input', (event) => {
    renderPokemons(event.target.value);
});