import { useState } from "react";

function PropertyForm() {
  const [formData, setFormData] = useState({
    title: "",
    pricePerShare: "",
    totalShares: "",
    image: null,
  });

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: files ? files[0] : value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    // TODO: Connect to IPFS/Supabase + smart contract
    alert(`Submitting property: ${formData.title}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white p-6 rounded shadow max-w-xl mx-auto space-y-4"
    >
      <div>
        <label className="block mb-1 font-semibold">Property Title</label>
        <input
          type="text"
          name="title"
          onChange={handleChange}
          value={formData.title}
          required
          className="w-full border p-2 rounded"
        />
      </div>

      <div>
        <label className="block mb-1 font-semibold">Price per Share (ETH)</label>
        <input
          type="number"
          name="pricePerShare"
          step="0.001"
          onChange={handleChange}
          value={formData.pricePerShare}
          required
          className="w-full border p-2 rounded"
        />
      </div>

      <div>
        <label className="block mb-1 font-semibold">Total Shares</label>
        <input
          type="number"
          name="totalShares"
          onChange={handleChange}
          value={formData.totalShares}
          required
          className="w-full border p-2 rounded"
        />
      </div>

      <div>
        <label className="block mb-1 font-semibold">Upload Image</label>
        <input
          type="file"
          name="image"
          accept="image/*"
          onChange={handleChange}
          className="w-full"
        />
      </div>

      <button
        type="submit"
        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
      >
        Submit Property
      </button>
    </form>
  );
}

export default PropertyForm;
