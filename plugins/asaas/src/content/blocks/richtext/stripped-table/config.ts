import { Block } from 'payload'

export const strippedTableBlock: Block = {
  slug: 'strippedTable',
  fields: [
    {
      name: 'tableData',
      label: 'Table Data',
      type: 'json',
      admin: {
        description:
          'Table Data in this format { "rows": [ { "cells": [ { "content": "Cell 1" } ] } ] }',
      },
      required: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'tableHeader',
          label: 'Table Header',
          type: 'text',
        },
        {
          name: 'stripColor',
          label: 'Strip Color',
          type: 'text',
          defaultValue: '#ceefce',
        },
        {
          name: 'firstRowHeader',
          label: 'First Row Header',
          type: 'checkbox',
          defaultValue: false,
        },
      ],
    },
  ],
}
