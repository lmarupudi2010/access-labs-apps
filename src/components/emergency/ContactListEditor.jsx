import React from "react";
import { Plus } from "lucide-react";
import ContactRow from "./ContactRow";
import { CONTACT_LIMIT } from "@/config/emergencyContacts";

// The family's own list of people to call. Rows are added and removed here and
// live only in the page's state.
export default function ContactListEditor({ contacts, onChange }) {
  const patch = (id, changes) =>
    onChange(contacts.map((contact) => (contact.id === id ? { ...contact, ...changes } : contact)));
  const remove = (id) => onChange(contacts.filter((contact) => contact.id !== id));
  const add = () =>
    onChange([
      ...contacts,
      { id: `contact-${Date.now()}`, name: "", relationship: "", phone: "" },
    ]);

  return (
    <div className="flex flex-col gap-2.5">
      {contacts.map((contact, index) => (
        <ContactRow
          key={contact.id}
          contact={contact}
          index={index}
          onChange={patch}
          onRemove={remove}
          canRemove={contacts.length > 1}
        />
      ))}

      {contacts.length < CONTACT_LIMIT ? (
        <button
          type="button"
          onClick={add}
          className="mt-1 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
        >
          <Plus className="w-4 h-4" /> Add another contact
        </button>
      ) : null}
    </div>
  );
}