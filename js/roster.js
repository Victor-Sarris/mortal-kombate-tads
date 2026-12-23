(function (MK) {
  "use strict";

  function makeFighter(nome, cor, especial, danoEspecial) {
    return new MK.FighterData({
      displayName: nome,
      color: cor,
      specialName: especial,
      specialDamage: danoEspecial,
      maxHealth: 100,
      walkSpeed: 220.0,
      jumpForce: 520.0,
      punchDamage: 8,
      kickDamage: 12
    });
  }

  /** Lista de personagens (equivalente a src/Roster.gd). */
  MK.Roster = Object.freeze({
    all: function () {
      return [
        makeFighter("LUTADOR 1", "#e74c3c", "Fúria", 20),
        makeFighter("LUTADOR 2", "#3498db", "Onda Azul", 20),
        makeFighter("LUTADOR 3", "#2ecc71", "Rasteira Verde", 20),
        makeFighter("LUTADOR 4", "#f1c40f", "Trovão", 20)
      ];
    }
  });
})(window.MortalKode = window.MortalKode || {});
