import { describe, expect, it } from "vitest";
import { contactKey, filterOrganizationContacts, mergeContacts } from "@/modules/contacts/list";

describe("lista de contactos", () => {
  it("une directorio e inscripciones por correo + nombre", () => {
    const merged = mergeContacts(
      [
        {
          id: "p1",
          email: "familia@example.com",
          firstName: "Pablo",
          lastName: "Aburto",
          phone: "2211111111",
          birthDate: "1989-03-07",
          gender: "male",
          lastCategory: "MAMUT",
        },
        {
          id: "p2",
          email: "familia@example.com",
          firstName: "Ezequiel",
          lastName: "Aburto",
          phone: null,
          birthDate: null,
          gender: null,
          lastCategory: null,
        },
      ],
      [
        {
          email: "familia@example.com",
          firstName: "Pablo",
          lastName: "Aburto",
          createdAt: new Date("2024-01-01"),
          eventId: "e1",
          eventName: "Carrera 1",
        },
      ],
    );

    expect(merged).toHaveLength(2);
    const pablo = merged.find((row) => row.firstName === "Pablo");
    const ezequiel = merged.find((row) => row.firstName === "Ezequiel");
    expect(pablo?.source).toBe("both");
    expect(pablo?.events.map((event) => event.name)).toEqual(["Carrera 1"]);
    expect(ezequiel?.source).toBe("directory");
    expect(ezequiel?.events).toEqual([]);
  });

  it("incluye inscritos que aún no están en el directorio", () => {
    const merged = mergeContacts(
      [],
      [
        {
          email: "nuevo@example.com",
          firstName: "Ana",
          lastName: "López",
          createdAt: new Date("2024-02-01"),
          eventId: "e2",
          eventName: "Trail",
        },
      ],
    );
    expect(merged).toHaveLength(1);
    expect(merged[0]?.source).toBe("registration");
    expect(merged[0]?.email).toBe("nuevo@example.com");
  });

  it("filtra por texto y evento", () => {
    const contacts = mergeContacts(
      [
        {
          id: "1",
          email: "a@example.com",
          firstName: "Ana",
          lastName: "López",
          phone: "555",
          birthDate: null,
          gender: null,
          lastCategory: null,
        },
      ],
      [
        {
          email: "a@example.com",
          firstName: "Ana",
          lastName: "López",
          createdAt: new Date(),
          eventId: "e1",
          eventName: "10K",
        },
      ],
    );
    expect(filterOrganizationContacts(contacts, { q: "555" })).toHaveLength(1);
    expect(filterOrganizationContacts(contacts, { eventId: "missing" })).toHaveLength(0);
    expect(filterOrganizationContacts(contacts, { eventId: "e1" })).toHaveLength(1);
  });

  it("genera clave estable por persona", () => {
    expect(contactKey("A@X.com", "  Ana ", "López")).toBe("a@x.com|ana|lópez");
  });
});
