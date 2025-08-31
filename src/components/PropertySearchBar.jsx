import React from "react";

const PropertySearchBar = () => {
  return (
    <div className="bg-white rounded-xl shadow-md max-w-7xl mx-auto px-6 py-4 -mt-12 relative z-10">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <input
          type="text"
          placeholder="Location"
          className="border px-3 py-2 rounded w-full"
        />
        <select className="border px-3 py-2 rounded w-full">
          <option>Property Type</option>
          <option>Apartment</option>
          <option>Villa</option>
          <option>Condo</option>
        </select>
        <input
          type="text"
          placeholder="Budget"
          className="border px-3 py-2 rounded w-full"
        />
        <button className="bg-black text-white px-4 py-2 rounded w-full">
          Search Now
        </button>
      </div>
    </div>
  );
};

export default PropertySearchBar;
