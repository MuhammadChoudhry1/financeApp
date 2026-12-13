"""Classify expense descriptions using TF-IDF and distance-weighted nearest neighbors."""

import math
import re
import unicodedata
from collections import Counter


MIN_EXAMPLES = 3
NEIGHBORS = 5
MIN_SIMILARITY = 0.55
MIN_VOTE_SHARE = 0.72
WORDS = re.compile(r"[^\W\d_]+", re.UNICODE)


def features(description):
    normalized = unicodedata.normalize("NFKC", description).casefold()
    words = [word for word in WORDS.findall(normalized) if len(word) > 1]
    return {(word,) for word in words} | set(zip(words, words[1:]))


def suggest_category(description, rows):
    examples = []
    example_count = 0
    seen = set()
    for text, category in rows:
        terms = features(text)
        if not terms:
            continue
        example_count += 1
        key = (frozenset(terms), category)
        if key not in seen:
            examples.append((terms, category))
            seen.add(key)

    if example_count < MIN_EXAMPLES:
        return {"category": None, "reason": "insufficient_history", "minimum_examples": MIN_EXAMPLES}

    description_terms = features(description)
    frequency = Counter(term for terms, _ in examples for term in terms)
    query = description_terms.intersection(frequency)
    if not query:
        return {"category": None, "reason": "no_match"}

    size = len(examples)
    idf = {term: 1 + 0.5 * math.log((1 + size) / (1 + count)) for term, count in frequency.items()}
    weights = {term: weight ** 2 * (0.7 if len(term) == 2 else 1) for term, weight in idf.items()}
    # Penalize unfamiliar words without also penalizing every word pair they create.
    coverage = math.sqrt(
        sum(len(term) == 1 for term in query) / sum(len(term) == 1 for term in description_terms)
    )
    query_norm = math.sqrt(sum(weights[term] for term in query))
    neighbors = []
    for terms, category in examples:
        shared = query.intersection(terms)
        if not shared:
            continue
        example_norm = math.sqrt(sum(weights[term] for term in terms))
        similarity = coverage * sum(weights[term] for term in shared) / (query_norm * example_norm)
        if similarity >= MIN_SIMILARITY:
            neighbors.append((similarity, category))

    if not neighbors:
        return {"category": None, "reason": "no_match"}

    neighbors.sort(reverse=True)
    cutoff = neighbors[min(len(neighbors), NEIGHBORS) - 1][0]
    votes = Counter()
    for similarity, category in neighbors:
        if similarity + 1e-9 < cutoff:
            break
        votes[category] += similarity ** 3

    category, winning_votes = votes.most_common(1)[0]
    if winning_votes < MIN_VOTE_SHARE * sum(votes.values()):
        return {"category": None, "reason": "ambiguous"}

    return {"category": category}
