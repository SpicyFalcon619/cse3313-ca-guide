'use strict';
/* Content 08: every encoding worked in Tasmin Sanjida's slides, checked against the encoder. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { encodeMips, decodeMips } = require('../src/mips.js');

const fields = (asm, pc) => encodeMips(asm, pc || 1000).fields.map(f => f.value);
const bin = (asm, pc) => encodeMips(asm, pc || 1000).fields.map(f => f.binary).join(' ');

test('Content 08 slide 8-10: R-type examples', () => {
  assert.deepEqual(fields('add $s1, $s2, $t1'), [0, 18, 9, 17, 0, 32]);
  assert.equal(bin('add $s1, $s2, $t1'), '000000 10010 01001 10001 00000 100000');
  assert.equal(encodeMips('add $s1, $s2, $t1').hex, '0x02498820');
  assert.deepEqual(fields('srl $s1, $s2, 20'), [0, 0, 18, 17, 20, 2]);
  assert.equal(bin('srl $s1, $s2, 20'), '000000 00000 10010 10001 10100 000010');
  assert.equal(encodeMips('srl $s1, $s2, 20').hex, '0x00128D02');
  assert.deepEqual(fields('jr $ra'), [0, 31, 0, 0, 0, 8]);
  assert.equal(bin('jr $ra'), '000000 11111 00000 00000 00000 001000');
  assert.equal(encodeMips('jr $ra').hex, '0x03E00008');
});

test('Content 08 slide 12: the largest shamt is 2^5 - 1 and the largest signed 16-bit field is 32767', () => {
  assert.equal(2 ** 5 - 1, 31);
  assert.equal(2 ** 15 - 1, 32767);
  assert.equal(32767 * 4, 131068);
});

test('Content 08 slide 13-16: I-type examples', () => {
  assert.equal(bin('andi $s1, $s2, 223'), '001100 10010 10001 0000000011011111');
  assert.equal(encodeMips('andi $s1, $s2, 223').hex, '0x325100DF');
  // bne $s1, $s2, 100: the slide divides the byte distance by 4; the field value is 25.
  assert.deepEqual(fields('bne $s1, $s2, ' + (1000 + 4 + 100)), [5, 17, 18, 25]);
  assert.equal(bin('bne $s1, $s2, ' + (1000 + 4 + 100)), '000101 10001 10010 0000000000011001');
  assert.equal(bin('lw $s1, 200($s2)'), '100011 10010 10001 0000000011001000');
  assert.equal(encodeMips('lw $s1, 200($s2)').hex, '0x8E5100C8');
  assert.equal(bin('sw $s1, 200($s2)'), '101011 10010 10001 0000000011001000');
  assert.equal(encodeMips('sw $s1, 200($s2)').hex, '0xAE5100C8');
});

test('Content 08 slide 18: lw and sw differ only in the opcode', () => {
  const a = fields('lw $s1, 200($s2)'), b = fields('sw $s1, 200($s2)');
  assert.equal(a[0], 35); assert.equal(b[0], 43);
  assert.deepEqual(a.slice(1), b.slice(1));
});

test('Content 08 slide 19-20: J-type examples', () => {
  assert.equal(bin('j 2000'), '000010 00000000000000000111110100');
  assert.deepEqual(fields('j 2000'), [2, 500]);
  assert.equal(encodeMips('j 2000').hex, '0x080001F4');
  assert.equal(bin('jal 10000'), '000011 00000000000000100111000100');
  // Slide 20 prints 00000000000000010011100010, which is 1250, not 2500: the slide's binary is one place short.
  assert.equal(parseInt('00000000000000010011100010', 2), 1250);
  assert.equal(parseInt('00000000000000100111000100', 2), 2500);
  assert.deepEqual(fields('jal 10000'), [3, 2500]);
  assert.equal(encodeMips('jal 10000').hex, '0x0C0009C4');
});

test('Content 08 slide 21: the five-instruction sequence', () => {
  assert.equal(bin('addi $sp, $sp, -8'), '001000 11101 11101 1111111111111000');
  assert.equal(bin('sw $ra, 0($sp)'), '101011 11101 11111 0000000000000000');
  assert.equal(bin('sw $s0, 4($sp)'), '101011 11101 10000 0000000000000100');
  assert.equal(bin('addi $v0, $s0, 0'), '001000 10000 00010 0000000000000000');
  assert.equal(bin('addi $s0, $zero, 1'), '001000 00000 10000 0000000000000001');
});

test('Content 01 and Content 08 check-yourself answers', () => {
  assert.equal(encodeMips('add $s0, $s1, $s2').hex, '0x02328020');
  assert.deepEqual(fields('sub $t0, $s1, $s2'), [0, 17, 18, 8, 0, 34]);
  assert.equal(encodeMips('sub $t0, $s1, $s2').hex, '0x02324022');
  assert.deepEqual(fields('sll $t0, $t1, 4'), [0, 0, 9, 8, 4, 0]);
  assert.equal(bin('lw $t0, 12($s0)'), '100011 10000 01000 0000000000001100');
  assert.equal(bin('addi $s0, $s1, -1'), '001000 10001 10000 1111111111111111');
  assert.equal(bin('jal 4000'), '000011 00000000000000001111101000');
});

test('decoder round trip for the slide words', () => {
  assert.equal(decodeMips('02498820').assembly, 'add $s1, $s2, $t1');
  assert.equal(decodeMips('0x03E00008').assembly, 'jr $ra');
  assert.equal(decodeMips('8E5100C8').assembly, 'lw $s1, 200($s2)');
});
