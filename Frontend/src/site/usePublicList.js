import { useEffect, useState } from 'react';
import { api } from '../utils/apiClient';

// One request per list for the whole visit, however many components show it
// (e.g. two banner sliders). Only the fixed public lists below are kept.
const requests = new Map();

const PUBLIC_LISTS = Object.freeze({
  banners: '/banners/public',
  announcements: '/announcements/public',
});

const load = (name) => {
  if (!requests.has(name)) {
    requests.set(
      name,
      api.get(PUBLIC_LISTS[name]).then(
        (data) => (Array.isArray(data) ? data : []),
        // A failed list just isn't shown (500 / 403 already opened their screen).
        () => [],
      ),
    );
  }
  return requests.get(name);
};

/**
 * A public list of the vendor's website: 'banners' | 'announcements'.
 * Returns null while loading, then an array (empty when the feature is off).
 */
const usePublicList = (name) => {
  const [items, setItems] = useState(null);

  useEffect(() => {
    let isCurrent = true;
    load(name).then((list) => {
      if (isCurrent) setItems(list);
    });
    return () => {
      isCurrent = false;
    };
  }, [name]);

  return items;
};

export default usePublicList;
